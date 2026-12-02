"""Export the registered browser instruments' displayed cuts for the two-view player.

Serve docs/ over HTTP, install Python Playwright and Chrome, then run this script.
It drives the original instrument's own clock. It never advances a physical model
using another instrument's clock. Saved weights are the published plot's predicted
occupations except where the instrument expressly counts arrivals or signed loads.
"""
import argparse
import asyncio
import gzip
import json
from pathlib import Path
import subprocess
from urllib.parse import urljoin
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'docs/LSS'
# Each row names a scientific clock, its published reading, and a short local meter.
BENCH = {
    'herald': ('time', 'cut', 'position'), 'compact': ('tick', 'clock', 'local'),
    'flat': ('time', 'clock', 'phase'), 'birth-recoil': ('cut', 'clock', 'port'),
    'custody': ('cut', 'clock', 'action'), 'gaps': ('time', 'clock', 'observed'),
    'enclosure': ('cut', 'time', 'interior'), 'mouth': ('time', 'reading', 'x'),
    'capture': ('tick', 'clock', 'local'), 'momentum': (None, 'result', 'reads'),
    'swap': ('timeline', 'stage', 'record'), 'chamber': ('timeline', 'stage', 'joined'),
    'exchange': ('tick', 'clock', 'local'), 'colour': ('tick', 'clock', 'local'),
    'calorimetry': ('timeline', 'stage', 'local'), 'guide': ('tick', 'clock', 'local'),
    'equilibrium': ('timeline', 'stage', 'local'), 'dynamics': ('timeline', 'stage', 'joined'),
    'probes': ('tick', 'tick-number', 'readings'),
}
# Observe the same addresses and weights that the published benchmark sends to its canvas.
HOOKS = {
    'material-loop-view': """
const originalRead = MaterialLoopView.prototype.read;
MaterialLoopView.prototype.read = function(weights, selected) {
  originalRead.call(this,weights,selected);
  const sites=this.graph.sites;
  window.playerSites=()=>({portWeights:sites.map((s,i)=>[s.station,s.port,weights[i]||0])});
};
""",
    'native-thermal-view': """
const originalRead = NativeThermalView.prototype.read;
NativeThermalView.prototype.read = function(word, ...args) {
  originalRead.call(this,word,...args);
  window.playerSites=()=>({cellWeights:this.cells.map((c,i)=>[c.offset,word[i]])});
};
""",
    'campaign-guide': """window.playerSites=()=>({cellWeights:ring.ring_indices.map((j,i)=>[patch.nodes[j],out.frames[Number(el('tick').value)].ports[i].reduce((a,b)=>a+b,0)])});""",
    'campaign-probes': """window.playerSites=()=>cfg.kind==='beam'?{cellWeights:patch.nodes.map((a,i)=>[a,result.frames[frame].cells[i]])}:{};""",
    'campaign-flat': """window.playerSites=()=>({cellWeights:[fixture.cells[0],fixture.cells[fixture.partner_cell]].map((c,j)=>[c.offset,trial.journal[Number(el('time').value)][j]/packet.shots_per_setting])});""",
    'campaign-gaps': """window.playerSites=()=>({portWeights:[[run.station,Number(el('port').value),numbers(Number(el('time').value),Number(el('channel').value))/packet.shots_per_setting]]});""",
    'campaign-enclosure': """window.playerSites=()=>({portWeights:run.journal[Number(el('cut').value)].shell_port_clicks.map((v,i)=>[meta.shell_cells[Math.floor(i/12)],i%12,v/dossier.shots_per_meter])});""",
}
SCOPE = {'flat':'Measured cell occupancy','gaps':'Interior detector clicks','enclosure':'Shell-port clicks',
         'chamber':'Signed local loads','calorimetry':'Signed local loads','equilibrium':'Local loads','dynamics':'Local occupation',
         'probes':'Instrument reading','guide':'Predicted click weight','momentum':'Measured spectrum','mouth':'Measured quadratures','swap':'Partner records'}
def registry():
    js = "import {experiments} from './docs/LSS/player-experiments.js'; console.log(JSON.stringify(experiments));"
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',js], cwd=ROOT))

async def capture(browser, base, e):
    key = Path(e['path']).stem.removeprefix('campaign-')
    if key not in BENCH or e.get('playerTimeline') == 'journal-relay': return
    slider, clock, meter = BENCH[key]
    if key == 'swap' and 'work' in e['params']:
        slider, clock, meter = 'work-phase', 'work-phase-name', 'work-readings'
    page = await browser.new_page(viewport={'width':950,'height':590})
    try:
        async def instrument(route):
            path = Path(route.request.url.split('?')[0]).stem
            source = SITE/(path+'.js')
            if path in HOOKS and source.is_file():
                await route.fulfill(body=source.read_text()+'\n'+HOOKS[path],content_type='text/javascript')
            else: await route.continue_()
        await page.route('**/*.js',instrument)
        await page.goto(urljoin(base,e['href']))
        await page.wait_for_function("""s=>{
          const meter=document.getElementById(s),text=meter?.textContent.trim();
          return meter && text && !meter.closest('[hidden]') && !/loading|resolving/i.test(text.slice(0,20));
        }""",arg=meter,timeout=70000)
        if key == 'probes':
            await page.wait_for_function("document.getElementById('validation').textContent.includes('match')")
        if key == 'herald' and e['params'].get('catalogue'):
            await page.wait_for_function("(s)=>document.getElementById('status').textContent.includes(s)",arg=str(e['params']['source']))
        acquisition = await page.evaluate("""({slider,clock,meter,key,settings})=>{
          const node=id=>document.getElementById(id);
          const brief=id=>{const el=node(id);if(!el)return '';if(el.tagName==='DL'){
            const terms=[...el.querySelectorAll('dt')];
            const row=terms.find(dt=>/signed local|measured|delivered|deposited|accepted|field energy|exchange.energy|stopping weight|raised weight/i.test(dt.textContent)) || terms[0];
            return row ? row.textContent+' · '+row.nextElementSibling.textContent : '';
          }return el.textContent.trim()};
          const input=slider&&node(slider),lo=input?Number(input.min||0):0;
          const hi=input&&!input.closest('[hidden]')?Number(input.max||0):lo;
          const count=Math.min(81,hi-lo+1),cuts=new Set();
          for(let i=0;i<count;i++) cuts.add(Math.round(lo+(hi-lo)*i/Math.max(1,count-1)));
          for (const value of [settings.sweep,settings.stage,settings.time]) if(value!=null&&+value>=lo&&+value<=hi)cuts.add(+value);
          let coverage;
          const frames=[...cuts].sort((a,b)=>a-b).map(cut=>{
            if(input) {input.value=cut;input.dispatchEvent(new Event('input',{bubbles:true}));}
            let label=brief(clock);if(key==='momentum'||label.length>60)label='Acquisition '+(cut+1);
            const readout=brief(meter),f={cut,label:label||'Acquisition '+(cut+1),reading:readout};
            const values=window.playerSites?.()||{};
            const channels={
              cellOffsets:(values.cellWeights||[]).map(r=>r[0]),
              ports:(values.portWeights||[]).map(r=>[r[0],r[1]])
            };
            if(!coverage)coverage=channels;
            else if(JSON.stringify(coverage)!==JSON.stringify(channels))throw Error('Instrument channel set changed during replay');
            for(const [field,rows] of Object.entries(values)){
              if(rows.some(row=>row.some(n=>!Number.isFinite(n))))throw Error('Unidentified local record');
              f[field]=rows.filter(r=>r.at(-1)!==0).map(r=>[...r.slice(0,-1),Number(r.at(-1).toPrecision(7))]);
            }
            return f;
          });
          return {frames,coverage};
        }""",{'slider':slider,'clock':clock,'meter':meter,'key':key,'settings':e['params']})
        frames=acquisition['frames']
        if not frames or not any(f['reading'] for f in frames): raise ValueError('Missing meter on reference preparation')
        result={'schema':1,'href':e['href'],'label':SCOPE.get(key,'Predicted port occupation'),'frames':frames,'coverage':acquisition['coverage']}
        dest=SITE/'data/player-readings'/(e['id']+'.json.gz')
        dest.parent.mkdir(exist_ok=True)
        dest.write_bytes(gzip.compress(json.dumps(result,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
        print(e['id'],len(frames),flush=True)
    finally:
        await page.close()

async def main(args):
    semaphore=asyncio.Semaphore(args.jobs)
    errors=[]
    async with async_playwright() as p:
        browser=await p.chromium.launch(channel='chrome')
        async def one(e):
            if args.id and e['id'] not in args.id: return
            if args.missing and (SITE/'data/player-readings'/(e['id']+'.json.gz')).exists():return
            async with semaphore:
                try: await capture(browser,args.base,e)
                except Exception as error: errors.append(e['id']);print('FAILED',e['id'],str(error),flush=True)
        await asyncio.gather(*(one(e) for e in registry()))
        await browser.close()
    if errors: raise SystemExit('Failed: '+', '.join(errors))
    files = sorted(f.name[:-len('.json.gz')] for f in (SITE/'data/player-readings').glob('*.json.gz'))
    (SITE/'player-readings.js').write_text('export const recordedInstruments = new Set('+json.dumps(files,indent=2)+');\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:8767/LSS/')
    parser.add_argument('--jobs',type=int,default=3)
    parser.add_argument('--id',action='append')
    parser.add_argument('--missing',action='store_true')
    asyncio.run(main(parser.parse_args()))
