"""Plot the retained calibration and held-out records; no new model calculation."""
from pathlib import Path
import json,gzip
import numpy as np
import matplotlib
matplotlib.use('Agg')
matplotlib.rcParams['svg.hashsalt']='ldc-calibration-v1'
import matplotlib.pyplot as plt

HERE=Path(__file__).resolve().parent
def load(name):
    data=(HERE/name).read_bytes()
    return json.loads(gzip.decompress(data) if name.endswith('.gz') else data)

protocol=load('calibration_protocol.json')
prediction=load('calibration_predictions.json')
holdout=load('calibration_holdout.json.gz')
truth={row['id']:row['programmedCoupling'] for row in protocol['fixtures']}
fit=prediction['fits']
fig=plt.figure(figsize=(12,9),layout='constrained')
grid=fig.add_gridspec(2,2,height_ratios=[1,1.2])
ax=fig.add_subplot(grid[0,0])
for index,row in enumerate(fit):
    value=row['fit']; center=(value['estimate']-truth[row['fixtureId']])*1e4
    error=np.array([[value['estimate']-value['gainInterval'][0]],[value['gainInterval'][1]-value['estimate']]])*1e4
    ax.errorbar(center,index,xerr=error,fmt='o',color='#1a638c',capsize=5)
ax.axvline(0,color='#777777',ls='--',lw=1)
ax.set_yticks(range(len(fit)),[f"Programmed g = {truth[row['fixtureId']]:+.1f}" for row in fit])
ax.set_xlabel(r'Estimated minus programmed gain ($\times 10^{-4}$)')
ax.set_title('A  Calibration with bounded report precision',loc='left',fontweight='bold')
ax.grid(axis='x',alpha=.18)

ax=fig.add_subplot(grid[0,1])
colors={'flux':'#277da1','phase':'#e07a15','phase_y':'#748d45'}
for reader in protocol['readers']:
    points=[]
    for index,row in enumerate(holdout['records']):
        target=next(item for item in prediction['predictions'] if item['fixtureId']==row['fixtureId'] and item['designId']==row['designId'])['calibrated']['records'][reader]
        actual=next(item['reportedProbability'] for item in row['cohorts'] if item['reader']==reader)
        radius=max(target['nominal']-target['interval'][0],target['interval'][1]-target['nominal'])
        points.append((index,(actual-target['nominal'])/radius))
    ax.plot([p[0] for p in points],[p[1] for p in points],'.',label=reader,color=colors[reader])
ax.axhspan(-1,1,color='#2d7c47',alpha=.08)
ax.axhline(1,color='#555555',ls='--',lw=1);ax.axhline(-1,color='#555555',ls='--',lw=1)
ax.set_ylim(-1.12,1.12);ax.set_xticks([2.5,8.5,14.5],['g = −0.8','g = 0','g = +0.8'])
ax.set_ylabel('Residual / predeclared interval radius')
ax.set_title('B  All 54 held-out records are enclosed',loc='left',fontweight='bold')
ax.legend(frameon=False,ncol=3,fontsize=9)

ax=fig.add_subplot(grid[1,:])
rows=[row for row in holdout['records'] if row['fixtureId']=='positive']
for index,row in enumerate(rows):
    target=next(item for item in prediction['predictions'] if item['fixtureId']==row['fixtureId'] and item['designId']==row['designId'])
    correct=target['calibrated']['records']['phase'];wrong=target['wrongSign']['records']['phase']
    actual=next(item['reportedProbability'] for item in row['cohorts'] if item['reader']=='phase')
    ax.errorbar(index-.08,correct['nominal'],yerr=np.array([[correct['nominal']-correct['interval'][0]],[correct['interval'][1]-correct['nominal']]]),fmt='o',color='#1a638c',capsize=5,label='Frozen calibrated prediction' if index==0 else None)
    ax.plot(index,actual,'x',ms=8,mew=1.5,color='#151515',label='Rounded held-out record' if index==0 else None)
    ax.plot(index+.08,wrong['nominal'],'D',ms=5,color='#bd4932',label='Opposite-sign prediction' if index==0 else None)
    ax.plot([index,index],[actual,wrong['nominal']],color='#bd4932',alpha=.2,lw=1)
labels=[]
for design in protocol['heldOutDesigns']:
    orientation='forward' if design['orientation']=='double_to_vacancy' else 'reverse'
    labels.append(f"{orientation}, F={design['incomingFluxThirds']:+d}/3\n{design['clockPulses']} clock pulses")
ax.set_xticks(range(len(rows)),labels)
ax.set_ylabel('Phase-projector hit probability')
ax.set_ylim(0,1);ax.grid(axis='y',alpha=.18)
ax.set_title('C  Signed phase records distinguish opposite gains; flux return cannot',loc='left',fontweight='bold')
ax.legend(frameon=False,ncol=3,loc='upper center',bbox_to_anchor=(.5,-.15))
fig.suptitle('Unified instrument: one calibration, new field and clock predictions',fontsize=15,fontweight='bold')
fig.supxlabel('Programmed calculations • report grid 1/4096 • supplied coherent continuation and common exposure reference',fontsize=10)
for extension in ('svg','png'):
    fig.savefig(HERE/f'calibration_results.{extension}',dpi=170,bbox_inches='tight',metadata={'Date':None} if extension=='svg' else {})
svg=HERE/'calibration_results.svg'
svg.write_text('\n'.join(line.rstrip() for line in svg.read_text().splitlines())+'\n')
print('Wrote calibration_results.svg and calibration_results.png from retained receipts.')
