#!/usr/bin/env node
import {consensusAtlas} from '../science/causal_charts/consensus_atlas.mjs';
import {parseArgs} from 'node:util';
import {writeFileSync} from 'node:fs';
const {values:v}=parseArgs({options:{level:{type:'string',default:'4'},seed:{type:'string'},output:{type:'string'},help:{type:'boolean'}}});
if(v.help){console.log('node tools/consensus-atlas.mjs --level 1|2|3|4 [--seed S] [--output FILE]');process.exit(0);}
const out=JSON.stringify(consensusAtlas({level:Number(v.level),seed:v.seed}),null,2)+'\n';
if(v.output)writeFileSync(v.output,out);else process.stdout.write(out);
