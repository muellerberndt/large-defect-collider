#!/usr/bin/env node
/** Run one headless collider command on a short-lived AWS instance and print its JSON result. */
import {parseArgs} from 'node:util';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';

const usage=`node tools/aws-run.mjs [options] -- <arguments of tools/causal-set.mjs>

Starts one EC2 instance, runs the same headless reader there at the pushed commit of this
checkout, returns the JSON it prints and terminates the instance. The instance has no key
pair and no inbound access. Its result comes back through the instance console, gzipped,
so a result may hold at most about 45 KB after compression. The player replays a saved
chart experiment from such a result like any other experiment file.

Options
  --type T        Instance type (default c7g.large). A type ending in g, gd or gn before the
                  size runs on arm64, any other on x86_64.
  --minutes N     Deadline after which the instance powers itself off (default 30, at most 720).
  --memory MB     Heap of the reader on the instance (default: three quarters of the type's memory).
  --name TEXT     Tag for the instance (default: the command name).
  --output FILE   Write the result there. Standard output otherwise.
  --dry-run       Print the launch plan and start nothing.

At most three instances may be pending or running in the account, and this tool starts one.
It needs the AWS command line with permission to run, describe and terminate instances.

Example
  node tools/aws-run.mjs --type c7g.2xlarge --minutes 60 -- chart --level 202 --tip 8 --space 3 --searches 400`;
const {values:v,positionals:command}=parseArgs({allowPositionals:true,options:{help:{type:'boolean'},type:{type:'string',default:'c7g.large'},minutes:{type:'string',default:'30'},
  memory:{type:'string'},name:{type:'string'},output:{type:'string'},'dry-run':{type:'boolean'}}});
if(v.help||!command.length){console.log(usage);process.exit(command.length||v.help?0:2);}
const fail=message=>{console.error(message);process.exit(2);};
const minutes=Number(v.minutes);
if(!Number.isInteger(minutes)||minutes<5||minutes>720)fail('Choose a deadline of 5 to 720 minutes.');
if(!/^[a-z][a-z0-9-]*\.[a-z0-9]+$/.test(v.type))fail('Name an instance type such as c7g.large.');
if(command.includes('--output'))fail('The result returns through this tool. Use its own --output.');
const root=fileURLToPath(new URL('..',import.meta.url)),git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
const sha=git('rev-parse','HEAD'),remote='https://github.com/muellerberndt/large-defect-collider';
const arm=/^[a-z]+\d+g[a-z]*\./.test(v.type),quote=text=>"'"+String(text).replaceAll("'","'\\''")+"'";
const name='ldc-'+(v.name??command[0]).replace(/[^A-Za-z0-9-]/g,'-').slice(0,40);
// The instance powers off at its deadline whatever happens, and powering off terminates it.
const script=`#!/bin/bash
systemd-run --on-active=${minutes}m /usr/sbin/poweroff
exec > /var/log/ldc-run.log 2>&1
say() { echo "LDC: $*" > /dev/console; }
say phase install
dnf install -y -q git nodejs22 || dnf install -y -q git nodejs20 || dnf install -y -q git nodejs
node=$(ls /usr/bin/node-22 /usr/bin/node-20 /usr/bin/node 2>/dev/null | head -1)
say phase source
git clone -q ${remote} /opt/ldc && cd /opt/ldc && git checkout -q ${sha} || { say failed source; sleep 15; poweroff; }
memory=${v.memory?Number(v.memory):'$(( $(awk \'/MemTotal/ {print $2}\' /proc/meminfo) * 3 / 4096 ))'}
say phase run
$node --max-old-space-size=$memory tools/causal-set.mjs ${command.map(quote).join(' ')} > /tmp/result.json 2> /tmp/error.txt
code=$?
say exit $code
gzip -9c /tmp/result.json | base64 -w 100 | while read -r line; do say data $line; done
tail -c 1500 /tmp/error.txt | base64 -w 100 | while read -r line; do say error $line; done
say done
sleep 25
poweroff
`;
const plan={name,type:v.type,architecture:arm?'arm64':'x86_64',deadline_minutes:minutes,commit:sha,source:remote,command:['tools/causal-set.mjs',...command],
  shutdown:'The instance terminates when it powers off, at the end of the run or at its deadline.',inbound_access:'none'};
if(v['dry-run']){console.log(JSON.stringify({...plan,user_data:script},null,1));process.exit(0);}

const aws=(...args)=>execFileSync('aws',[...args,'--output','json'],{encoding:'utf8',maxBuffer:1<<26});
const text=(...args)=>execFileSync('aws',[...args,'--output','text'],{encoding:'utf8',maxBuffer:1<<26}).trim();
try{git('merge-base','--is-ancestor',sha,'origin/main');}catch{fail('Push this commit to main first. The instance runs the pushed source.');}
const busy=JSON.parse(aws('ec2','describe-instances','--filters','Name=instance-state-name,Values=pending,running','--query','Reservations[].Instances[].InstanceId'));
if(busy.length>=3)fail('Three instances are pending or running in this account. Stop one first.');
const image=text('ssm','get-parameter','--name','/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-'+(arm?'arm64':'x86_64'),'--query','Parameter.Value');
const tags='ResourceType=instance,Tags=[{Key=Name,Value='+name+'},{Key=Project,Value=large-defect-collider}]';
const id=text('ec2','run-instances','--image-id',image,'--instance-type',v.type,'--instance-initiated-shutdown-behavior','terminate',
  '--user-data',script,'--tag-specifications',tags,'--metadata-options','HttpTokens=required','--query','Instances[0].InstanceId');
console.error('Started '+id+' ('+v.type+'). It powers off after '+minutes+' minutes at the latest.');
const stop=()=>{try{aws('ec2','terminate-instances','--instance-ids',id);}catch{}};
process.on('SIGINT',()=>{stop();process.exit(130);});
let result=null,phase='';
try{
  const until=Date.now()+(minutes+3)*60000;
  while(Date.now()<until&&!result){
    await new Promise(resolve=>setTimeout(resolve,15000));
    let lines=[];
    try{lines=text('ec2','get-console-output','--instance-id',id,'--latest','--query','Output').split('\n').map(l=>/LDC: (.*)$/.exec(l)?.[1]).filter(Boolean);}catch{}
    const latest=lines.findLast(l=>l.startsWith('phase ')||l.startsWith('failed '));
    if(latest&&latest!==phase){phase=latest;console.error('  '+phase);}
    if(lines.some(l=>l.startsWith('failed ')))throw Error('The instance could not fetch the source.');
    if(lines.includes('done')){
      const part=word=>Buffer.from(lines.filter(l=>l.startsWith(word+' ')).map(l=>l.slice(word.length+1)).join(''),'base64');
      result={code:Number(lines.find(l=>l.startsWith('exit '))?.slice(5)),output:gunzipSync(part('data')).toString(),error:part('error').toString()};
    }else if(text('ec2','describe-instances','--instance-ids',id,'--query','Reservations[0].Instances[0].State.Name')==='terminated')throw Error('The instance ended before it reported a result.');
  }
  if(!result)throw Error('No result arrived before the deadline.');
}finally{
  stop();
  console.error('Terminated '+id+'.');
}
if(result.code){console.error(result.error.trim());process.exit(1);}
if(v.output){writeFileSync(v.output,result.output);console.error('Wrote '+v.output+'.');}
else process.stdout.write(result.output);
