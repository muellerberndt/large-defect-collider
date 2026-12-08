#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {verifyStudy} from '../science/row1_charge_attachment/study.mjs';
import {verifyEchoExact} from '../science/row1_charge_attachment/echo_exact.mjs';

const root=new URL('../',import.meta.url);
try{
  const manifest=JSON.parse(await readFile(new URL('science/row1_charge_attachment/MANIFEST.json',root),'utf8'));
  for(const entry of manifest.files){
    assert.ok(!entry.path.startsWith('/')&&!entry.path.split('/').includes('..'),'Manifest paths remain inside the checkout');
    const bytes=await readFile(new URL(entry.path,root));
    assert.equal(bytes.length,entry.bytes,entry.path+' length');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,entry.path+' SHA-256');
  }
  const numerical=await verifyStudy(),exact=await verifyEchoExact();
  assert.equal(numerical.fixedLoadBranches+numerical.echoBranches+numerical.chargeGapControlBranches,4068);
  assert.equal(exact.nativeElectricPhaseAcquired,false);
  console.log(JSON.stringify({passed:true,manifestFiles:manifest.files.length,
    completeNumericalBranches:4068,exactSourceCases:exact.exactEchoCases,
    halfOffsetTotalVariation:numerical.halfVsZeroTotalVariation,
    changedGapTotalVariation:numerical.changedChargeGapTotalVariation,
    dephasedTotalVariation:numerical.dephasedHalfVsZeroTotalVariation,
    localAssessment:numerical.localAssessment,
    scope:'Source-compatible conditional detector and identifiability audit; no full row award requested.'},null,2));
}catch(error){console.error(error.stack??error);process.exitCode=1;}
