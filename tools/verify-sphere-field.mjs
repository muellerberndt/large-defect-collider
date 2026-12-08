#!/usr/bin/env node
/** Verify the field on the complete sphere: the charts, the eleven exact statements, the saved results and the controls that must fail. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sphereChart,chartFromWiring,chartDigest,chartExportChunks,sha256,SphereField,stabilityBound,restrictFaces,refinement,fieldLevels} from '../docs/LSS/sphere-field.js';
import {rational,showFraction,ElectricField} from '../docs/LSS/electric-field.js';
import {nativeRegion,settle} from '../docs/LSS/native-settlement.js';
import {registeredSeeds} from '../docs/LSS/native-preparation.js';
import {openWaveReplays} from '../docs/LSS/openwave-replays.js';
import {decodeCamera} from '../docs/LSS/player-camera.js';
import * as study from '../science/sphere_field/study.mjs';
import {readOptions} from './options.mjs';

const usage=`node tools/verify-sphere-field.mjs [--quick]

Recomputes the registered study, checks it byte for byte against science/sphere_field/results.json and
verifies the charts, the exact statements and the controls that must fail.
  --quick  Recomputes Levels 1 to 3 and the parts that join several charts, and takes Levels 4 to 8 from the
           saved study. Every other check runs. The mutation run uses it.`;
const {values:options}=readOptions({options:{help:{type:'boolean'},quick:{type:'boolean'}}});
if(options.help){console.log(usage);process.exit(0);}
const quick=Boolean(options.quick);

const root=fileURLToPath(new URL('..',import.meta.url)),ok=label=>console.log('ok  '+label);
const THIRD=rational(1,3),ZERO=rational(0),KINDS=['seeded','full'];
const add=(a,b)=>rational(a.n*b.d+b.n*a.d,a.d*b.d),sub=(a,b)=>rational(a.n*b.d-b.n*a.d,a.d*b.d),mul=(a,b)=>rational(a.n*b.n,a.d*b.d);
const same=(a,b)=>a.n===b.n&&a.d===b.d,fraction=text=>{const [n,d='1']=text.split('/');return rational(BigInt(n),BigInt(d));};
const kernel=(await WebAssembly.instantiate(readFileSync(root+'docs/LSS/engine/lss.wasm'))).instance.exports;

// ---------- Pinned readings ----------
// Level, enrollment, V, E, F, bridges, corners of the largest face, SHA-256 of the canonical export.
const CHARTS=[
  [1,'seeded',80,105,27,4,29,'bad8956d45dda20ebf9005ec998c5ff2dfd33075d8453b03b04b9dc2b6f4be41'],
  [1,'full',80,120,42,0,6,'d31069c070d60abb671b035b5de5d02fbc9dae2d2887c922b7520fe6238f447a'],
  [2,'seeded',317,409,94,26,59,'e1a3aec9526e43c8d27f73b2ef6754c7a91e74071b6f4a40d75156dbe305d0fa'],
  [2,'full',320,480,162,0,6,'96319460c9cffe4dc18d14d9cb0a140d3c91b65d34fb9bbc01fd5cf2660b1b72'],
  [3,'seeded',1278,1671,395,76,71,'7bcfaee6553f56d2f82a9cd5c5217619d68a567fb0be9c6684ed8359c7823ca7'],
  [3,'full',1280,1920,642,0,6,'e22fe65ee1e29a82097da396686036cff2291bb6350afe9c19040e19406c39a0'],
  [4,'seeded',5113,6789,1678,263,78,'c20e073db61f1caf306590c8e8577f24d079ea63cb417f48aa9b6b8f5ec9a5de'],
  [4,'full',5120,7680,2562,0,6,'9b102c5a64c68f7c3ab1a02eba4c081f2441a8fcf903e6ba31bee82d3b364b81'],
  [5,'seeded',20430,27022,6594,1014,96,'25588d6d12478da14ad076b19a37dbffe79f28eaa30dac05bcb8379ae05c6070'],
  [5,'full',20480,30720,10242,0,6,'4bb77d1c0f50c85b629e782965e2a7ec95a6659ebae05fec38162ee458415c46'],
  [6,'seeded',81703,108014,26313,4032,120,'d02eb7b4d2bfb2d232f308f0a794051d2cb2709b897a341ffe94eaebac47eae7'],
  [6,'full',81920,122880,40962,0,6,'46f2778c27468fe1f1ad95c560f1e61b1cf17ab699dc856351cfe77fb3c329b0'],
  [7,'seeded',326865,431990,105127,16082,126,'0e238a92897d775bd3a124b02da9d30654a8d8e06bebc16a0abe5fcc9a012b1e'],
  [7,'full',327680,491520,163842,0,6,'28f177c4f52ef5aeed4deeea35453210fc2bcaeb9d790cc38a9f884ff996bb51'],
  [8,'seeded',1307271,1726907,419638,65037,180,'41bd0d8947bc4d6cd05840e0f06492b2ab29d6a0f884fb38bca18284242dbb4d'],
  [8,'full',1310720,1966080,655362,0,6,'a09900e6ee3c3b76dfb224c2067e7b1af22578adac7fb1312fda52000db98100'],
];
// Faces of the seeded chart by area, as area:count, by level. A fully enrolled chart has 12 faces of area 5/6 and N/2 - 10 of area 1.
const AREAS=[null,
  '5/6:7 1:11 11/6:3 2:3 17/6:1 4:1 29/6:1',
  '5/6:6 1:62 11/6:2 2:8 3:5 23/6:2 4:2 29/6:1 5:3 6:1 7:1 59/6:1',
  '5/6:5 1:276 11/6:2 2:61 17/6:1 3:19 23/6:1 4:10 5:9 6:4 7:2 47/6:1 8:1 9:1 65/6:1 71/6:1',
  '5/6:8 1:1238 11/6:1 2:242 17/6:1 3:88 4:34 5:26 35/6:1 6:16 41/6:1 7:7 8:6 9:3 10:4 11:1 13:1',
  '5/6:8 1:4732 11/6:1 2:1039 17/6:1 3:396 4:183 29/6:1 5:108 6:51 7:24 8:15 53/6:1 9:12 10:11 11:4 12:5 13:1 16:1',
  '5/6:8 1:18927 11/6:4 2:4047 3:1640 4:757 5:399 6:228 7:118 8:68 9:47 10:21 11:18 12:14 13:8 14:5 16:1 17:1 18:1 20:1',
  '5/6:7 1:75552 11/6:2 2:16434 17/6:1 3:6402 4:3060 29/6:1 5:1528 6:847 41/6:1 7:499 8:301 9:184 10:89 11:83 12:51 13:34 14:19 15:8 16:5 17:7 18:3 19:7 21:2',
  '5/6:9 1:301465 11/6:1 2:65613 3:25596 23/6:1 4:11961 29/6:1 5:6233 6:3473 7:2013 8:1231 9:725 10:447 11:328 12:201 13:136 14:67 15:40 16:25 17:24 18:14 19:15 20:7 21:6 22:2 23:1 24:2 30:1'];
// The seeded chart, by level: owners outside the component, of these with no enrolled gateway, abstained gateways, enrolled gateways outside,
// outside components with a ring, groups of native faces enclosed by a ring, groups after the abstained gateways alone, outside components as [owners, gateways, count].
const OUTSIDE=[
  [1,0,0,15,0,0,0,27,[]],
  [2,3,0,69,2,0,0,94,[[3,2,1]]],
  [3,2,2,249,0,0,0,395,[[1,0,2]]],
  [4,7,7,891,0,0,0,1678,[[1,0,7]]],
  [5,50,34,3689,9,0,0,6594,[[1,0,34],[2,1,6],[4,3,1]]],
  [6,217,138,14820,46,1,1,26314,[[1,0,138],[2,1,28],[3,2,3],[4,3,2],[6,6,1]]],
  [7,815,576,59394,136,0,0,105127,[[1,0,576],[2,1,84],[3,2,11],[4,3,4],[5,4,3],[7,6,1]]],
  [8,3449,2375,238567,606,0,0,419638,[[1,0,2375],[2,1,365],[3,2,81],[4,3,14],[5,4,5],[6,5,1],[7,6,2]]],
];
// Twelve steps of a seeded field: level, enrollment, the form Q, the form with +h, the total flux, owners with a nonzero Gauss sum,
// digits of the common denominator by step, SHA-256 of the field after the twelfth step.
const RUNS=[
  [1,'seeded','174734569/117600','1806117881/1058400','-14977/504',80,[3,9,14,20,25,30,35,41,46,52,57,63,67],'89045e18718aa6d1b0c008612156b2ebd4663d21728705c1838b595b2b03afdf'],
  [1,'full','1170263117/529200','381642397/176400','-409/45',80,[3,5,6,7,8,10,11,13,14,15,16,18,19],'f36a1014003294cda12573b9b5aa384495d515da8006d1addef285e42128cedc'],
  [2,'seeded','2778409961/529200','117351139/21168','-1/63',313,[3,12,21,30,39,48,58,66,76,85,94,103,112],'1f02949974c6e3bea72c4b88f7fe60d9fa1ea62c84f51f46243c6f11a196fd89'],
  [2,'full','1840285043/264600','972875509/132300','15067/420',317,[3,5,6,7,8,9,10,11,12,14,15,16,17],'01da9e1e8b572f8dc9eabdf6e044b04088e6f177afe3b0bbbc530ffeb5ffa15b'],
  [3,'seeded','2288584031/88200','15336307/600','-100571/1260',1263,[3,14,26,39,50,63,75,87,99,111,123,135,147],'f6beeb2a68ee70a5df563346c745ec5e56bec305f6034c31099f09e2c6a044ae'],
  [3,'full','5957961691/211680','30194300707/1058400','-11593/120',1271,[3,5,6,7,8,9,10,11,11,13,14,15,16],'6951f225c5fc861b32eccd50b6e0b4cea28cc8f377799f388559938ebb03e04c'],
  [4,'seeded','2296557553/21168','11421059357/105840','241/420',5069,[3,12,22,31,40,49,58,68,77,86,95,105,114],'aa8bdd00d78668daa47b7785f05c19729c43e4004674ec1c6b3d096ccb1e02ce'],
  [4,'full','12931204577/117600','118847126149/1058400','-382877/2520',5085,[3,5,6,7,8,9,10,11,11,12,13,14,15],'60de842668ab6dadd950bd6291be5e1c6c4f46655c41feb53696bfee9138ddb8'],
];
// Level 4, 200 steps: enrollment, the form Q, the total flux, owners with a nonzero Gauss sum, digits of the denominator every 25 steps, SHA-256 of the field.
const LONG=[
  ['seeded','113290700779/1058400','-619691/2520',5057,[3,232,462,692,922,1152,1382,1613,1843],'2846287b886077cd6dc9c16a284e22016d81c9f5b8d3f02de60f175d3277c8f1'],
  ['full','62094180319/529200','259421/1260',5084,[3,28,54,78,103,128,153,178,203],'c1e5c93d6e1c543df66634db91a31f5654776d51294e70ff9e37158e1c3cb943'],
];
// The antisymmetric form of a seeded pair: level, enrollment, sigma with the tracked potential, sigma with the potential read from a root face,
// the change of the rooted reading in one step, sigma of the pair with zero total flux.
const SIGMA=[
  [1,'seeded','19475/1008','23215781/176400','-60517669/7673400','341851141/2822400'],
  [1,'full','-17652487/176400','-1440067/176400','-27315539/661500','351350933/3528000'],
  [2,'seeded','9354761/176400','3210413/176400','61815587/661500','-23660357047/169344000'],
  [2,'full','792017/88200','8923321/44100','-777899/9450','2528697049/42336000'],
  [3,'seeded','33414433/58800','6019217/11760','4029163/36750','-202022211991/677376000'],
  [3,'full','-3326189/11025','-21967357/88200','-10646/2205','-589840322903/677376000'],
  [4,'seeded','-1540883/19600','-703883/19600','-10311079/165375','-244271441363/2709504000'],
  [4,'full','20858707/22050','-68260883/22050','605087243/264600','511875894241/387072000'],
];
// The leading principal minors of mu A - C^T C that are positive, counted from the first: level, enrollment, at mu = 12, 9 and 8.
const MINORS=[[1,'seeded',27,27,8],[1,'full',42,42,7],[2,'seeded',94,94,22],[2,'full',162,162,10]];
// Faces at the largest ratio of seams to corners on the seeded chart, by level. On a fully enrolled chart every face is.
const TIGHT=[null,18,68,281,1246,4740,18935,75559,301474];
// The signal cone: level, enrollment, the kicked face or seam, corners of the source faces, rings of the chart from the source,
// then by step 1 to 8: faces with b, seams with E, seams with a face within ring n - 1.
const CONES=[
  [2,'seeded',0,[5],7,[1,5,20,37,62,78,92,94],[5,34,102,187,289,350,382,383],[5,36,105,187,290,350,382,383]],
  [2,'seeded',25,[59],5,[1,15,35,64,87,94,94,94],[29,94,200,310,371,383,383,383],[29,98,202,311,374,383,383,383]],
  [2,'seeded',70,[6],7,[1,7,22,39,62,84,92,94],[6,33,103,188,293,355,383,383],[6,37,105,190,295,356,383,383]],
  [2,'seeded',0,[5,6],6,[2,6,21,43,67,86,94,94],[10,39,119,207,314,373,383,383],[10,39,119,208,314,374,383,383]],
  [2,'full',0,[5],12,[1,6,16,31,51,71,91,111],[5,20,55,100,160,210,270,320],[5,25,60,110,170,230,290,350]],
  [2,'full',1,[6],11,[1,7,18,34,54,76,98,120],[6,25,64,114,178,244,308,372],[6,29,67,119,181,247,313,377]],
  [2,'full',101,[5],12,[1,6,16,31,51,71,91,111],[5,20,55,100,160,210,270,320],[5,25,60,110,170,230,290,350]],
  [2,'full',0,[5,6],11,[2,9,21,38,59,80,101,122],[10,33,76,128,192,254,316,376],[10,36,77,132,195,258,321,382]],
  [3,'seeded',0,[5],14,[1,4,18,36,60,99,146,202],[5,35,85,153,294,478,672,905],[5,35,90,164,297,483,680,907]],
  [3,'seeded',11,[71],11,[1,20,50,88,136,190,241,293],[37,128,254,443,642,854,1069,1253],[37,133,260,444,646,858,1075,1257]],
  [3,'seeded',231,[6],14,[1,7,19,38,65,96,135,184],[6,30,84,165,278,413,593,828],[6,34,88,166,280,418,599,832]],
  [3,'seeded',0,[5,12],14,[2,6,23,42,65,104,153,206],[13,48,101,176,323,502,697,913],[13,48,107,186,323,507,706,915]],
  [3,'full',0,[5],24,[1,6,16,31,51,76,106,141],[5,20,55,100,165,240,335,440],[5,25,60,110,175,255,350,460]],
  [3,'full',1,[6],23,[1,7,18,34,55,81,112,148],[6,25,64,115,184,265,364,474],[6,29,67,120,188,271,369,481]],
  [3,'full',361,[5],24,[1,6,16,31,51,76,106,141],[5,20,55,100,165,240,335,440],[5,25,60,110,175,255,350,460]],
  [3,'full',0,[5,6],23,[2,9,21,38,60,87,119,156],[10,33,76,129,202,285,388,500],[10,36,77,133,204,290,391,506]],
  [4,'seeded',0,[5],24,[1,5,17,44,82,136,201,271],[5,38,107,212,406,661,935,1300],[5,39,109,219,411,662,944,1303]],
  [4,'seeded',105,[78],21,[1,22,45,89,146,218,298,407],[40,115,252,459,696,984,1400,1786],[40,124,255,460,703,993,1404,1803]],
  [4,'seeded',877,[17],24,[1,9,23,45,77,107,158,213],[13,48,104,206,317,465,666,918],[13,49,108,210,320,468,671,924]],
  [4,'seeded',0,[5,6],24,[2,6,17,44,82,136,201,271],[10,43,107,212,406,661,935,1300],[10,43,109,219,411,662,944,1303]],
  [4,'full',0,[5],48,[1,6,16,31,51,76,106,141],[5,20,55,100,165,240,335,440],[5,25,60,110,175,255,350,460]],
  [4,'full',1,[6],47,[1,7,18,34,55,81,112,148],[6,25,64,115,184,265,364,475],[6,29,67,120,188,271,369,482]],
  [4,'full',1361,[5],48,[1,6,16,31,51,76,106,141],[5,20,55,100,165,240,335,440],[5,25,60,110,175,255,350,460]],
  [4,'full',0,[5,6],47,[2,9,21,38,60,87,119,156],[10,33,76,129,202,285,388,501],[10,36,77,133,204,290,391,507]],
];
// The kick of E on the first seam between two hexagons: level, enrollment, seam, rings of the chart from its two faces, then by step 1 to 8:
// faces with b, faces within ring n - 1.
const HEXAGON_CONES=[
  [2,'seeded',9,6,[2,7,29,55,79,93,94,94],[2,7,29,55,79,93,94,94]],
  [2,'full',1,11,[2,8,20,36,56,76,96,116],[2,10,23,41,62,84,105,126]],
  [3,'seeded',12,12,[2,7,21,58,102,154,200,259],[2,8,28,68,112,162,206,267]],
  [3,'full',1,23,[2,8,20,36,58,84,116,152],[2,10,23,41,64,92,125,163]],
  [4,'seeded',8,23,[2,7,25,58,103,154,218,295],[2,9,27,62,109,159,232,314]],
  [4,'full',1,47,[2,8,20,36,58,84,116,152],[2,10,23,41,64,92,125,163]],
];
// Records inside the cone: level, enrollment, kicks on seams with two faces, pairs (kick, owner Y of the seam, other owner X), pairs with
// rho(X) = floor(d / 2), of these at d = 2, then on Levels 1 and 2 the pairs (kick, owner X that is no end of the seam), the steps of the exact run and the readings
// of an owner X at the steps before rho(X) + 1.
const RECORDS=[[1,'seeded',101,15958,2243,212,7878,275,10337],[1,'full',120,18960,9720,480,9360,480,19380],[2,'seeded',383,242056,9932,795,120645,1988,314607],[2,'full',480,306240,141900,1920,152640,4620,736860],
  [3,'seeded',1595,4073630,52748,3587],[3,'full',1920,4911360,2160420,7680],[4,'seeded',6526,66721824,268418,15830],[4,'full',7680,78627840,33674820,30720]];
// Nonzero entries of T^T T on the seeded charts of Levels 1 to 8. On a fully enrolled chart they are F + 2 E.
const CORNER_ENTRIES=[null,177,646,2753,11724,46096,184001,735125,2934548];
// The brackets: level, enrollment, readings (seams and face fluxes), ordered pairs of readings with a nonzero bracket, ordered pairs of faces one ring apart.
const BRACKETS=[[1,'seeded',132,404,150],[1,'full',162,480,240],[2,'seeded',503,1532,552],[2,'full',642,1920,960],
  [3,'seeded',2066,6380,2358],[3,'full',2562,7680,3840],[4,'seeded',8467,26104,10046],[4,'full',10242,30720,15360]];
// The support of one update: level, enrollment, readings of single faces, then for the step and for the inverse step: entries of the map read, readings that use the first ring.
const SLICES=[[1,'seeded',233,3887,202,989,229],[1,'full',282,3282,240,1242,282],[2,'seeded',886,17296,766,3736,860],[2,'full',1122,13482,960,4962,1122],
  [3,'seeded',3661,71303,3190,15589,3585],[3,'full',4482,54282,3840,19842,4482]];
// Level 4 regions: enrollment, centre, radius, faces, faces with the first ring, kicks off the enlargement, kicks off the region,
// readings of the region moved by the kicks off the region under the step and under the inverse step.
const REGIONS=[
  ['seeded',0,0,1,5,8074,8151,5,5],['seeded',0,2,17,44,7865,8007,53,60],['seeded',105,1,22,45,7838,7970,58,63],['seeded',839,3,36,64,7758,7932,59,70],
  ['full',0,0,1,6,9797,9819,5,6],['full',0,2,16,31,9670,9794,25,34],['full',1,1,7,18,9736,9777,17,22],['full',1281,3,37,61,9566,9696,42,60],
];
// The registered step on a patch of hexagons: level, centre face, rings to the nearest pentagon, radius, faces, seams,
// the last step at which the complete chart equals the patch, the first step at which it differs.
const PATCHES=[[2,3,2,1,7,30,2,3],[3,42,5,3,37,132,4,5],[4,134,10,3,37,132,4,5]];
// Theorem 8. A write of three thirds on one seam along the walk of its plus face, then four steps: b of the plus face by step,
// its flux, and the changes of its seams along the walk as [change, seams].
const ALONE={
  one_hexagon_alone:{b:['-1','-4/3','-7/9','8/27'],flux:'8/27',changes:[['-76/81',6]]},
  one_pentagon_alone:{b:['-6/5','-8/5','-14/15','16/45'],flux:'8/27',changes:[['-152/135',5]]},
};
// The fully enrolled chart at the face farthest from the pentagons, Levels 3 and 4: b of the plus face by step, the changes along its walk, b of the minus face.
const HONEYCOMB={b:['-1','-11/9','-43/81','115/243'],changes:[['-1108/729',1],['-554/729',2],['-362/729',2],['-347/729',1]],minus:'-115/243'};
// The first strict birth of the registered settlement: level, owners, slot, owner with the double, then on the fully enrolled and on the seeded chart
// [corners of the plus face, corners of the minus face, b of the plus face, b of the minus face, change of the written seam], then the seeded plus face alone [b, change].
const BIRTHS=[
  [1,[1,3],1,1,[6,6,'563/1215','-563/1215','-1114/729'],[12,29,'-3129113/869223960','22613490947/207961832430','-2112876623243/2495541989160'],['-91/1458','-2665/4374']],
  [3,[0,256],0,256,[6,5,'2042/3645','-46/81','-17659/10935'],[12,5,'64187/182250','-7211/10935','-1942733/1640250'],['-91/1458','-2665/4374']],
  [4,[0,256],2,256,[5,6,'46/81','-2042/3645','-17659/10935'],[5,30,'539579/1366875','-285727/4100625','-30359977/24603750'],['16/45','-152/135']],
];
// Theorem 10 on the registered seed: level, seams, gateways off the chart, faces, faces of the fully enrolled chart, the kinetic term, the potential term,
// and for the plain step of the fully enrolled chart: gateways off the chart left nonzero, seams that differ after the projection.
const MERGED=[
  [1,105,15,27,42,'2473346/11025','19913251/10080',15,84],
  [2,409,71,94,162,'2033147981/1058400','516121943/88200',71,313],
  [3,1671,249,395,642,'1453740571/423360','6928920847/352800',249,1245],
  [4,6789,891,1678,2562,'9189698257/705600','13126180757/176400',890,4702],
];
// Two seeds with a ring of enrolled gateways outside the component: level, seed, V, E, F, bridges, SHA-256 of the export, outside components, gateways off the chart,
// then under the rule of abstained gateways alone: F, gateways off the chart between two faces, readings left on them over six steps, the two potential terms.
const RINGS=[
  [2,'211',312,414,104,14,'4ed0021246e27fd255ea560b3f54b86edf1fb886c317cdfad5e7329a226a1208',[[2,1,1],[6,6,1]],66,105,5,30,'7107313/1764','35646077/8820'],
  [3,'131',1271,1665,396,70,'3d01626f0a67835eb78b36dfc47d930dd4dbd9eedbcd06c80d897ac0238b5a5d',[[1,0,2],[7,7,1]],255,397,6,36,'3220315319/176400','3239366519/176400'],
];
// Theorem 11: level, enrollment, readings; the narrow class [unknowns, invariance equations, descent equations, invariance equations of the two-form, forms kept modulo the prime];
// the wide class [incidences, flux pairs, seam pairs, invariance equations, descent equations, dimension on all readings, dimension with descent alone,
// invariance equations of the two-form, forms kept modulo the prime]; the weighted two-form on the pair where the canonical one is zero.
const FORMS=[
  [1,'seeded',132,[206,3873,311,1064,57],[206,75,821,7217,1981,146,50,1325,680],'9/10'],
  [1,'full',162,[240,3390,360,1881,1],[240,120,570,6930,1542,1,80,2871,282],'1/5'],
  [2,'seeded',503,[792,19685,1201,6061,241],[792,276,4072,47044,9444,913,184,11311,3389],'27/35'],
  [2,'full',642,[960,14550,1440,9046,1],[960,480,2370,32460,6342,1,320,17171,1122],'1/5'],
];
// The control with unit area on one pentagon: level, enrollment, the form with the chart's areas before and the altered area sum.
const UNIT=[[1,'seeded','67648645/42336','241/6'],[1,'full','38364799/16800','241/6'],[2,'seeded','234293249/35280','961/6'],[2,'full','496848337/66150','961/6'],
  [3,'seeded','1399026631/50400','3841/6'],[3,'full','5081169757/176400','3841/6']];

// ---------- The saved results are the registered study, recomputed ----------
const savedText=readFileSync(root+'science/sphere_field/results.json','utf8'),saved=JSON.parse(savedText);
const fresh=JSON.parse(JSON.stringify(study.wholeStudy({through:quick?3:8}))),head=study.documentHead({whole:true});
// --quick takes Levels 4 to 8 and the long run of Level 4 from the saved study. Every recomputed part is still compared below.
if(quick){for(const part of ['levels','registered_step'])fresh[part]={...saved[part],...fresh[part]};fresh.long_run=saved.long_run;}
assert.equal(registeredSeeds.sphere,'2026120113');
assert.deepEqual(head,{schema:'ldc.sphere-field.v1',
  source:{release:'20261203-electric-seams-v1',seed:'2026120113',
    preparation:'Complete spheres of Levels 1 to 8. The seeded chart is settled from the seed by the primary repair. A gateway is enrolled unless the settlement abstains at it. The fully enrolled chart enrols every gateway.'},
  reading:'Counts and exact fractions of the field on the chart of the enrolled component of observer 0. The chart is built from the wiring and the settlement words of the whole sphere, and no single observer holds it. A face step is one update of that chart and no reading of a clock. The form Q is no calibrated energy. Every number is a diagnostic of the computation.',
  step:'1/3'});
assert.deepEqual(Object.keys(saved).sort(),[...Object.keys(head),...Object.keys(fresh)].sort());
for(const key of Object.keys(head))assert.deepEqual(saved[key],head[key],'The saved '+key+' differs from the head of the tool.');
for(const key of Object.keys(fresh))assert.deepEqual(saved[key],fresh[key],'The saved '+key+' differs from the study.');
assert.equal(savedText,study.documentText({...head,...fresh}));
assert.deepEqual(Object.keys(fresh.levels),['1','2','3','4','5','6','7','8']);
ok(quick?'science/sphere_field/results.json: Levels 1 to 3, the registered step of Levels 2 and 3, the local forms, the current response, the ring seeds and the controls recomputed and equal; Levels 4 to 8 read from the file'
  :'science/sphere_field/results.json is the registered study, recomputed and equal byte for byte');
const at=(level,kind)=>fresh.levels[level][kind];

// ---------- The charts ----------
// Every stated check of one chart, from its digest and its second counts. Throws on a chart that fails one.
function chartHolds(d,c){
  assert.equal(d.V-d.E+d.F,2,'Euler');
  assert.equal(d.euler,2);
  assert.deepEqual([d.native_pentagons,d.native_hexagons,d.native_faces],[12,d.sphere_owners/2-10,d.sphere_owners/2+2]);
  assert.equal(d.darts_with_one_native_face,0);
  assert.deepEqual([d.area_sum,d.half_the_owners],[String(d.sphere_owners/2),String(d.sphere_owners/2)]);
  assert.deepEqual([d.rank_C,d.face_classes_joined_by_seams],[d.F-1,1]);
  assert.equal(d.V+d.owners_outside,d.sphere_owners);
  assert.equal(d.faces_by_area.reduce((sum,[,count])=>sum+count,0),d.F);
  if(!c)return;
  assert.deepEqual(c.boundary_walks,{walks:d.F,seam_sides:2*d.E,darts_in_another_face:0,faces_with_two_walks:0,faces_with_other_corners:0,owners_outside:d.owners_outside,owners_outside_in_two_faces:0});
  assert.deepEqual(c.bridges_by_lowpoint,{bridges:d.bridges,owners_reached:d.V,seams_classed_otherwise:0});
  assert.equal(c.entries_of_D_C_not_zero,0);
  assert.deepEqual(c.rank_by_tree,{classes:1,tree_seams:d.F-1,tree_rows_out_of_order:0,rank:d.F-1});
  assert.equal(c.rank_by_elimination,d.level<=4?d.F-1:undefined);
  assert.equal(c.outside.gateways_off_the_chart_between_two_faces,0);
  assert.equal(c.outside.abstained_gateways+c.outside.enrolled_gateways_outside+d.E,3*d.sphere_owners/2);
}
const areas=d=>d.faces_by_area.map(([area,count])=>area+':'+count).join(' ');
for(const [level,kind,V,E,F,bridges,largest,hash] of CHARTS){
  const {digest:d,checks:c}=at(level,kind),n=20*4**level;
  chartHolds(d,c);
  assert.deepEqual([d.level,d.enrollment,d.observer,d.sphere_owners,d.V,d.E,d.F,d.bridges,d.largest_face.corners,d.sha256],[level,kind,0,n,V,E,F,bridges,largest,hash]);
  assert.equal(d.seed,kind==='full'?null:'2026120113');
  if(kind==='full'){
    assert.deepEqual([V,E,F,bridges,d.owners_outside,d.groups_after_abstained_gateways],[n,3*n/2,n/2+2,0,0,F]);
    assert.equal(areas(d),'5/6:12 1:'+(n/2-10));
    assert.deepEqual(c.outside,{owners:0,owners_with_no_enrolled_gateway:0,components:[],components_with_a_ring:0,groups_enclosed_by_a_ring:0,abstained_gateways:0,enrolled_gateways_outside:0,gateways_off_the_chart_between_two_faces:0});
  }else{
    const [,owners,isolated,abstained,foreign,rings,enclosed,groups,components]=OUTSIDE[level-1];
    assert.equal(areas(d),AREAS[level]);
    assert.deepEqual([d.owners_outside,d.enrolled_gateways_outside,d.groups_after_abstained_gateways],[owners,foreign,groups]);
    assert.deepEqual(c.outside,{owners,owners_with_no_enrolled_gateway:isolated,components,components_with_a_ring:rings,groups_enclosed_by_a_ring:enclosed,abstained_gateways:abstained,enrolled_gateways_outside:foreign,gateways_off_the_chart_between_two_faces:0});
    assert.equal(groups-F,enclosed);
    assert.equal(components.reduce((sum,[v,,count])=>sum+v*count,0),owners);
  }
}
ok('charts of Levels 1 to 8, seeded and fully enrolled: V - E + F = 2, twelve native pentagons, the two darts of every gateway in two native faces, area sum N/2, rank C = F - 1, D C = 0, bridges by low points, boundary walks');
ok('chart digests: V, E, F, bridges, faces by area and the SHA-256 of the export equal the pins on all sixteen charts');

// The counts of the seeded chart a second time, from the settlement words alone: the component by a search over the gateways the
// settlement does not abstain at, and the faces as the closed walks along its seams.
function recount(level){
  const region=nativeRegion({level}),{peers,back}=region,{words}=settle(region),n=region.owners,inside=new Uint8Array(n),queue=[0];
  inside[0]=1;
  for(let k=0;k<queue.length;k++)for(let d=3*queue[k];d<3*queue[k]+3;d++)if(words[d]>>4!==3&&!inside[peers[d]]){inside[peers[d]]=1;queue.push(peers[d]);}
  const seam=d=>words[d]>>4!==3&&inside[(d-d%3)/3]===1,walk=new Int32Array(3*n).fill(-1);
  let sides=0,walks=0,bridges=0;
  for(let first=0;first<3*n;first++){
    if(!seam(first))continue;
    sides++;
    if(walk[first]>=0)continue;
    let d=first;
    do{walk[d]=walks;d=3*peers[d]+(back[d]+1)%3;while(!seam(d))d=d-d%3+(d%3+1)%3;}while(d!==first);
    walks++;
  }
  for(let d=0;d<3*n;d++)if(seam(d)&&d<3*peers[d]+back[d]&&walk[d]===walk[3*peers[d]+back[d]])bridges++;
  return [queue.length,sides/2,walks,bridges];
}
for(const [level,kind,V,E,F,bridges] of CHARTS)if(kind==='seeded'&&level<=6)assert.deepEqual(recount(level),[V,E,F,bridges]);
ok('the seeded counts V, E, F and bridges of Levels 1 to 6 follow a second time from the settlement words and the walks along the seams');

// ---------- The export and the digest ----------
assert.equal(sha256(['abc']),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
assert.equal(sha256([]),'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
{
  const text='The field of observer 0. '.repeat(41);
  assert.equal(sha256([text.slice(0,55),text.slice(55,64),text.slice(64,119),text.slice(119)]),createHash('sha256').update(text).digest('hex'));
  assert.throws(()=>sha256(['é']),/ASCII/);
}
const charts=new Map();
const chartOf=(level,kind)=>{const key=level+kind;if(!charts.has(key))charts.set(key,sphereChart({level,full:kind==='full'}));return charts.get(key);};
for(const [level,kind,V,E,F,bridges,,hash] of CHARTS){
  if(level>5)continue;
  const text=[...chartExportChunks(chartOf(level,kind))].join(''),x=JSON.parse(text),n=20*4**level,seen=new Set(),member=new Set(x.owners);
  assert.equal(createHash('sha256').update(text).digest('hex'),hash);
  assert.deepEqual([x.schema,x.level,x.seed,x.enrollment,x.observer,x.sphere_owners],['ldc.sphere-chart.v1',level,kind==='full'?null:'2026120113',kind,0,n]);
  assert.deepEqual([x.owners.length,x.seams.length,x.seam_faces.length,x.seam_sign.length,x.areas.length,x.corners.length],[V,E,E,E,F,F]);
  assert.equal(x.owners.length-x.seams.length+x.areas.length,2);
  assert.ok(x.owners.every((a,i)=>Number.isInteger(a)&&a>=0&&a<n&&(!i||x.owners[i-1]<a)));
  x.seams.forEach(([a,b],i)=>{
    const [left,right]=x.seam_faces[i];
    assert.ok(a<b&&member.has(a)&&member.has(b)&&!seen.has(a*n+b)&&left>=0&&left<F&&right>=0&&right<F);
    assert.equal(x.seam_sign[i],left===right?0:1);
    seen.add(a*n+b);
  });
  assert.equal(x.seam_sign.filter(sign=>!sign).length,bridges);
  // Three corners per owner of the sphere: the areas sum to N/2.
  assert.equal(x.corners.reduce((sum,k)=>sum+k,0),3*n);
  x.corners.forEach((k,f)=>assert.ok(same(fraction(x.areas[f]),rational(k,6))));
  // D C = 0 on the exported lists.
  const sum=new Map(),bump=(a,f,s)=>sum.set(a*F+f,(sum.get(a*F+f)??0)+s);
  x.seams.forEach(([a,b],i)=>{const [left,right]=x.seam_faces[i],s=x.seam_sign[i];if(s){bump(a,left,s);bump(a,right,-s);bump(b,left,-s);bump(b,right,s);}});
  assert.ok([...sum.values()].every(value=>value===0));
}
ok('the canonical exports of Levels 1 to 5: SHA-256 by the module and by node:crypto equal the pins, Euler, D C = 0 and the area sum hold on the exported lists');

// ---------- The instrument refuses what it cannot read ----------
assert.deepEqual(fieldLevels,{min:1,max:8});
assert.throws(()=>sphereChart({level:0}),/level 1 to 8/);
assert.throws(()=>sphereChart({level:9}),/level 1 to 8/);
assert.throws(()=>sphereChart({level:1,merge:'some'}),/merge rule/);
{
  const chart=chartOf(1,'seeded'),field=new SphereField(chart).kickFace(0);
  assert.throws(()=>field.step(rational(3,5)),/stability bound/);
  assert.throws(()=>field.step(1/3),/exact rational/);
  assert.throws(()=>field.kickFace(chart.faces),/Missing face/);
  assert.throws(()=>field.kickSeam(-1),/Missing registered seam/);
  assert.throws(()=>field.read(0,79),/Missing registered seam/);
  field.step(rational(4,7));
  const bound=stabilityBound(chart);
  assert.deepEqual([showFraction(bound.gershgorin),bound.theorem,bound.admits(THIRD),bound.admits(rational(4,7)),bound.admits(rational(3,5)),bound.admits(rational(15,26)),bound.admits(rational(26,45))],['12',12,true,true,false,true,false]);
  // A wiring whose gateways are not reciprocal has no chart.
  const peers=Int32Array.from(chart.peers),enrolled=Uint8Array.from(chart.enrolled);
  [peers[0],peers[1]]=[peers[1],peers[0]];
  assert.throws(()=>chartFromWiring({owners:80,peers,back:chart.back,enrolled:chart.enrolled}),/not reciprocal/);
  enrolled[0]^=1;
  assert.throws(()=>chartFromWiring({owners:80,peers:chart.peers,back:chart.back,enrolled}),/not reciprocal/);
  assert.throws(()=>chartFromWiring({owners:80,peers:chart.peers,back:chart.back,enrolled:chart.enrolled,observer:80}),/outside the wiring/);
  assert.deepEqual(chartDigest(chartFromWiring({owners:80,peers:chart.peers,back:chart.back,enrolled:chart.enrolled})).faces_by_area,at(1,'seeded').digest.faces_by_area);
}
ok('refusals: levels outside 1 to 8, a step with no strict bound (3/5), a step that is no exact rational, a missing face or seam, a wiring that is not reciprocal');
{
  // The outward reading on a stepped chart: read(a, b) is the stored reading from the smaller owner, and the far end reads its negative.
  const chart=chartOf(2,'seeded'),draw=study.stream('verifier outward reading'),{seamA,seamB}=chart;
  const field=new SphereField(chart).load(Array.from(chart.left,()=>study.pick(draw)),Array.from({length:chart.faces},()=>study.pick(draw)));
  for(let k=0;k<3;k++)field.step(THIRD);
  let nonzero=0;
  for(let i=0;i<seamA.length;i++){
    const x=field.seam(i);
    if(x.n)nonzero++;
    assert.ok(same(field.read(seamA[i],seamB[i]),x)&&same(field.read(seamB[i],seamA[i]),rational(-x.n,x.d)));
  }
  assert.ok(nonzero>400);
  // The chart of another observer: on the sphere of Level 2 and seed 211 owner 24 lies outside the component of owner 0.
  const region=nativeRegion({level:2,seed:211}),{words}=settle(region),enrolled=Uint8Array.from(words,w=>w>>4===3?0:1),wiring={owners:region.owners,peers:region.peers,back:region.back,enrolled};
  const zero=chartFromWiring(wiring),other=chartFromWiring({...wiring,observer:24});
  assert.deepEqual([zero.owners.length,zero.seamA.length,zero.faces,zero.inside[24]],[312,414,104,0]);
  assert.deepEqual([other.observer,other.owners.length,other.seamA.length,other.faces,other.bridges,[...other.corners].sort((x,y)=>x-y),other.inside[24],other.inside[0]],[24,6,6,2,1,[5,955],1,0]);
  const d=chartDigest(other);
  assert.deepEqual([d.V,d.E,d.F,d.euler,d.rank_C,d.area_sum],[6,6,2,2,1,'160']);
}
ok('the outward reading: read(a, b) is the seam reading and read(b, a) its negative on every seam of a stepped Level 2 chart; the chart of observer 24 on the sphere of seed 211 holds 6 owners, 6 seams with one bridge, and 2 faces of 5 and 955 corners');

// ---------- An independent reference on the export alone ----------
// The step, the form, the Gauss sums and the stability identity in rational arithmetic on the exported lists, against the instrument.
function referenceRun(level,kind,steps=3){
  const chart=chartOf(level,kind),x=JSON.parse([...chartExportChunks(chart)].join('')),F=x.areas.length,area=x.areas.map(fraction),draw=study.stream('reference L'+level+' '+kind);
  let E=x.seams.map(()=>study.pick(draw)),b=x.areas.map(()=>study.pick(draw));
  const field=new SphereField(chart).load(E,b);
  const turn=E=>{const out=new Array(F).fill(ZERO);x.seam_faces.forEach(([l,r],i)=>{if(x.seam_sign[i]){out[l]=add(out[l],E[i]);out[r]=sub(out[r],E[i]);}});return out;};
  const form=(E,b)=>{const t=turn(E);let sum=ZERO;for(const e of E)sum=add(sum,mul(e,e));b.forEach((v,f)=>{sum=add(sum,sub(mul(area[f],mul(v,v)),mul(THIRD,mul(v,t[f]))));});return sum;};
  const gauss=E=>{const out=new Map(x.owners.map(a=>[a,ZERO]));x.seams.forEach(([a,c],i)=>{out.set(a,add(out.get(a),E[i]));out.set(c,sub(out.get(c),E[i]));});return x.owners.map(a=>out.get(a));};
  const agree=()=>{
    const sums=field.gauss(),own=gauss(E);
    return E.every((e,i)=>same(e,field.seam(i)))&&b.every((v,f)=>same(v,field.face(f))&&same(mul(area[f],v),field.flux(f)))&&same(form(E,b),field.form(THIRD))&&own.every((g,k)=>same(g,sums[k]))&&turn(E).every((t,f)=>same(t,field.circulation(f)));
  };
  const first=form(E,b),charges=gauss(E);
  assert.ok(agree());
  for(let k=0;k<steps;k++){
    const t=turn(E);
    b=b.map((v,f)=>sub(v,mul(THIRD,mul(t[f],rational(area[f].d,area[f].n)))));
    E=E.map((e,i)=>x.seam_sign[i]?add(e,mul(THIRD,sub(b[x.seam_faces[i][0]],b[x.seam_faces[i][1]]))):e);
    field.step(THIRD);
    assert.ok(agree(),'The instrument departs from the reference at step '+(k+1)+'.');
    assert.ok(same(form(E,b),first)&&gauss(E).every((g,i)=>same(g,charges[i])));
  }
  // x^T (12 A - C^T C) x = sum over seams of (x_left + x_right)^2 + sum over faces of 2 (corners - seams) x^2, and no term is negative.
  const v=x.areas.map(()=>study.pick(draw)),seams=new Array(F).fill(0);
  let quadratic=ZERO,squares=ZERO;
  x.seam_faces.forEach(([l,r],i)=>{
    if(!x.seam_sign[i])return;
    seams[l]++;seams[r]++;
    const d=sub(v[l],v[r]),s=add(v[l],v[r]);
    quadratic=sub(quadratic,mul(d,d));squares=add(squares,mul(s,s));
  });
  v.forEach((value,f)=>{
    assert.ok(seams[f]<=x.corners[f]);
    quadratic=add(quadratic,mul(rational(2*x.corners[f]),mul(value,value)));squares=add(squares,mul(rational(2*(x.corners[f]-seams[f])),mul(value,value)));
  });
  assert.ok(same(quadratic,squares)&&quadratic.n>=0n);
}
for(const level of [1,2,3])for(const kind of KINDS)referenceRun(level,kind);
ok('an independent rational reference on the exported lists of Levels 1 to 3 equals the instrument over three steps: every seam, face, flux, circulation, Gauss sum and the form Q');

// ---------- Theorems 1 to 3: reversibility, Gauss, the conserved form ----------
for(const [level,kind,form,plus,flux,charged,digits,hash] of RUNS){
  const r=at(level,kind).conservation;
  assert.deepEqual([r.steps,r.step,r.digits_listed_every],[12,'1/3',1]);
  assert.deepEqual([r.one_step_restored_by_its_inverse,r.restored_by_inverse_steps],[true,true]);
  assert.deepEqual([r.steps_with_gauss_kept,r.owners_with_a_gauss_sum],[12,charged]);
  assert.deepEqual([r.steps_with_the_form_kept,r.form,r.steps_with_flux_kept,r.total_flux],[12,form,12,flux]);
  assert.deepEqual(r.denominator_digits,digits);
  assert.equal(r.field_sha256,hash);
  // The control: the form with +h in place of -h.
  assert.deepEqual([r.form_with_plus_h,r.steps_with_the_plus_form_kept],[plus,0]);
  assert.notEqual(r.form_with_plus_h_after_one_step,plus);
}
for(const [kind,form,flux,charged,digits,hash] of LONG){
  const r=fresh.long_run[kind];
  assert.deepEqual([r.steps,r.digits_listed_every,r.steps_with_the_form_kept,r.steps_with_gauss_kept,r.steps_with_flux_kept,r.one_step_restored_by_its_inverse,r.restored_by_inverse_steps],[200,25,200,200,200,true,true]);
  assert.deepEqual([r.form,r.total_flux,r.owners_with_a_gauss_sum,r.denominator_digits,r.field_sha256],[form,flux,charged,digits,hash]);
}
// The same on the instrument alone, by its documented calls: Level 3, seeded, from the stream of the study.
{
  const chart=chartOf(3,'seeded'),draw=study.stream('L3 seeded conservation');
  const field=new SphereField(chart).load(Array.from(chart.left,()=>study.pick(draw)),Array.from({length:chart.faces},()=>study.pick(draw)));
  const first=field.clone(),form=field.form(THIRD),gauss=field.gauss(),flux=field.totalFlux();
  assert.equal(showFraction(form),RUNS[4][2]);
  for(let k=0;k<12;k++){
    field.step(THIRD);
    assert.ok(same(field.form(THIRD),form)&&same(field.totalFlux(),flux)&&field.gauss().every((g,i)=>same(g,gauss[i])));
    assert.ok(!same(field.form(rational(-1,3)),first.form(rational(-1,3))));
  }
  assert.equal(field.digest(),RUNS[4][7]);
  assert.equal(String(field.den).length,147);
  // The inverse with another step does not restore the field. The inverse with the same step does.
  assert.equal(field.clone().step(rational(1,4),true).step(rational(1,4)).equals(field),true);
  assert.equal(field.clone().step(THIRD).step(rational(1,4),true).equals(field),false);
  for(let k=0;k<12;k++)field.step(THIRD,true);
  assert.ok(field.equals(first));
}
ok('theorem 1, reversibility: one step and twelve steps are undone exactly by the inverse steps, Levels 1 to 4, both enrollments');
ok('theorem 2, Gauss: every Gauss sum D E is kept over twelve steps (80, 313, 1263 and 5069 owners with a nonzero sum on the seeded charts)');
ok('theorem 3, the form Q = E.E + b.A.b - h b.C^T.E and the total flux are kept over twelve steps, Levels 1 to 4, and over 200 steps on Level 4 (denominators of 1,843 and 203 digits)');

// ---------- Theorems 4 and 9: the antisymmetric form and the dual scalar form ----------
for(const [level,kind,sigma,rooted,change,zero] of SIGMA){
  const r=at(level,kind).potential;
  assert.deepEqual([r.steps,r.sigma,r.steps_with_sigma_kept],[12,sigma,12]);
  assert.deepEqual([r.steps_with_the_dual_step_equal_to_the_instrument,r.steps_with_the_second_difference_law,r.second_difference_steps],[12,11,11]);
  assert.equal(r.form_in_dual_variables,r.form_of_the_instrument);
  // With q read from a fixed root face the form moves by a term in the total fluxes. A pair with zero total flux keeps it.
  assert.deepEqual([r.rooted.sigma,r.rooted.change,r.rooted.predicted_change,r.rooted.zero_total_sigma,r.rooted.zero_total_sigma_tracked,r.rooted.zero_total_steps_kept],[rooted,change,change,zero,zero,12]);
  assert.ok(fraction(change).n!==0n&&same(sub(fraction(r.rooted.after_one_step),fraction(rooted)),fraction(change)));
}
for(const level of [1,2,3])for(const kind of KINDS)assert.deepEqual(at(level,kind).step_keeps,{bracket_entries_that_differ:0,two_form_entries_that_differ:0});
// The same on the instrument alone: two fields built as E = C q, with q carried as q + h b' from the readings of the instrument.
// The control keeps q where it was, and sigma moves.
function sigmaKept(chart,tag,carry=true){
  const draw=study.stream(tag),F=chart.faces,{left,right}=chart,gradient=q=>Array.from(left,(l,i)=>l===right[i]?ZERO:sub(q[l],q[right[i]]));
  const make=()=>{const q=Array.from({length:F},()=>study.pick(draw));return {q,field:new SphereField(chart).load(gradient(q),Array.from({length:F},()=>study.pick(draw)))};};
  const x=make(),y=make(),sigma=()=>{let sum=ZERO;for(let f=0;f<F;f++)sum=add(sum,sub(mul(x.q[f],y.field.flux(f)),mul(y.q[f],x.field.flux(f))));return sum;},first=sigma();
  assert.notEqual(first.n,0n);
  for(let k=0;k<4;k++){
    for(const state of [x,y]){
      state.field.step(THIRD);
      if(!carry)continue;
      state.q=state.q.map((value,f)=>add(value,mul(THIRD,state.field.face(f))));
      assert.ok(gradient(state.q).every((value,i)=>same(value,state.field.seam(i))),'E = C q fails after a step.');
    }
    if(!same(sigma(),first))return false;
  }
  return true;
}
for(const level of [1,2])for(const kind of KINDS){
  assert.equal(sigmaKept(chartOf(level,kind),'verifier sigma L'+level+' '+kind),true);
  assert.equal(sigmaKept(chartOf(level,kind),'verifier sigma L'+level+' '+kind,false),false);
}
ok('theorem 4, the antisymmetric form: sigma of a seeded pair is kept over twelve steps with q stepped as q + h A^-1 flux, Levels 1 to 4, and T J T^T = J entry by entry on Levels 1 to 3');
ok('theorem 9, the dual scalar form: flux - h C^T C q and q + h A^-1 flux equal the instrument at every step, the second difference of q is -h^2 A^-1 C^T C q, and Q is the same form in (q, flux)');

// ---------- Theorem 5: stability ----------
for(const [level,kind] of CHARTS){
  const s=at(level,kind).checks.stability,{F,E}=at(level,kind).digest;
  assert.deepEqual([s.premise_holds,s.max_seams_per_corner,s.max_sides_per_corner,s.gershgorin_bound,s.theorem_bound],[true,'1','1','12','12']);
  assert.deepEqual([s.admits_one_third,s.admits_four_sevenths,s.admits_three_fifths],[true,true,false]);
  assert.deepEqual([s.seams,s.corners,s.faces_at_the_maximum],[5,5,kind==='full'?F:TIGHT[level]]);
  assert.equal('leading_minors' in s,level<=2);
  assert.deepEqual(s.corner_identity,{nonzero_entries_of_T_T:kind==='full'?F+2*E:CORNER_ENTRIES[level],entries_that_differ:0});
}
// The corner identity as a quadratic form over every owner of the sphere, for whole x on the faces:
// 3 sum_f corners_f x_f^2 - 2 sum over seams (x_left - x_right)^2 = sum over owners (x on its three corners)^2.
function cornerForm(chart,tag){
  const draw=study.stream(tag),{left,right,corners,nativeOfDart,faceOfNative}=chart;
  for(let trial=0;trial<2;trial++){
    const x=Array.from({length:chart.faces},()=>BigInt(draw()%25)-12n);
    let lhs=0n,rhs=0n;
    for(let f=0;f<chart.faces;f++)lhs+=3n*BigInt(corners[f])*x[f]*x[f];
    for(let i=0;i<left.length;i++){const d=x[left[i]]-x[right[i]];lhs-=2n*d*d;}
    for(let a=0;a<chart.sphereOwners;a++){let sum=0n;for(let k=0;k<3;k++)sum+=x[faceOfNative[nativeOfDart[3*a+k]]];rhs+=sum*sum;}
    if(lhs!==rhs)return false;
  }
  return true;
}
for(const level of [1,2,3,4])for(const kind of KINDS)assert.equal(cornerForm(chartOf(level,kind),'verifier corners L'+level+' '+kind),true);
// The control: with no merge step a gateway that is no seam parts two faces, and the identity fails.
for(const level of [1,2])assert.equal(cornerForm(sphereChart({level,merge:false}),'verifier corners L'+level+' no merge'),false);
for(const [level,kind,twelve,nine,eight] of MINORS){
  const m=at(level,kind).checks.stability.leading_minors;
  assert.deepEqual(m,{faces:at(level,kind).digest.F,positive_at_12:twelve,positive_at_9:nine,positive_at_8:eight});
  assert.ok(twelve===m.faces&&nine===m.faces&&eight<m.faces);
}
ok('theorem 5, stability: the corner identity 18 A - 2 C^T C = T^T T holds entry by entry on all sixteen charts and as a quadratic form over every owner of the sphere on Levels 1 to 4, so C^T C <= 9 A and every step h < 2/3 is stable; with no merge step the identity fails');
ok('theorem 5, the guard: no face has more seams than corners on all sixteen charts, so the Gershgorin bound is 12 on every chart; 1/3 and 4/7 are admitted, and 3/5, stable by the bound 9, is refused');
ok('theorem 5 on Levels 1 and 2: every leading minor of 12 A - C^T C and of 9 A - C^T C is positive, and 8 A - C^T C is not positive definite');

// ---------- Theorem 6: the signal cone ----------
{
  let row=0;
  for(const level of [2,3,4])for(const kind of KINDS){
    const cases=at(level,kind).signal_cone;
    assert.deepEqual(cases.map(c=>c.kick),['b on face 0','b on the largest face','b on the face farthest from face 0','E on the first seam with two faces','E on the first seam between two hexagons']);
    for(const c of cases){
      const hexagons=c.kick==='E on the first seam between two hexagons';
      // Nothing lies outside the cone and a seam with E reaches ring n: the bound is attained by some seam at every step.
      c.rows.forEach(([n,withB,ball,farFace,withE,near,farSeam,outside],k)=>{
        assert.equal(n,k+1);
        assert.equal(outside,0);
        assert.ok(withB<=ball&&withB>0);
        assert.deepEqual([farFace,farSeam],[Math.min(n-1,c.rings),Math.min(n,c.rings)]);
        assert.ok(withE<=near&&withE>0);
      });
      assert.ok(c.rings>=5);
      if(hexagons){
        const [pinLevel,pinKind,seam,rings,faces,ball]=HEXAGON_CONES.find(([l,k])=>l===level&&k===kind);
        assert.deepEqual([pinLevel,pinKind,c.seam,c.corners,c.rings,c.rows.map(r=>r[1]),c.rows.map(r=>r[2])],[level,kind,seam,[6,6],rings,faces,ball]);
        continue;
      }
      const [pinLevel,pinKind,source,corners,rings,faces,seams,reach]=CONES[row++];
      assert.deepEqual([pinLevel,pinKind,c.face??c.seam,c.corners,c.rings],[level,kind,source,corners,rings]);
      assert.deepEqual([c.rows.map(r=>r[1]),c.rows.map(r=>r[4]),c.rows.map(r=>r[5])],[faces,seams,reach]);
      // From these four kicks b fills the ball of ring n - 1 at every step.
      for(const r of c.rows)assert.equal(r[1],r[2]);
    }
  }
  assert.equal(row,CONES.length);
  // From the seam between two hexagons the two fronts start with opposite signs and cancel on faces of the ball: on the fully enrolled
  // charts 2 of the 10 faces within ring 1 hold b = 0 after two steps, the faces at the two ends of the seam.
  for(const [level,kind,,,faces,ball] of HEXAGON_CONES){
    const zeros=faces.map((x,k)=>ball[k]-x);
    if(kind==='full')assert.deepEqual([zeros[0],zeros[1],ball[1]],[0,2,10]);
    assert.equal(zeros.some(Boolean),!(level===2&&kind==='seeded'));
  }
}
{
  // The two faces at the ends of the kicked seam hold b = 0 after two steps, on the instrument alone: Level 3, fully enrolled.
  const chart=chartOf(3,'full'),c=at(3,'full').signal_cone[4],{left,right,seamA,seamB,nativeOfDart,faceOfNative}=chart,field=new SphereField(chart).kickSeam(c.seam);
  field.step(THIRD).step(THIRD);
  const ends=[seamA[c.seam],seamB[c.seam]].map(a=>[0,1,2].map(s=>faceOfNative[nativeOfDart[3*a+s]]).find(f=>f!==left[c.seam]&&f!==right[c.seam]));
  assert.ok(ends[0]!==ends[1]&&ends.every(f=>field.b[f]===0n));
  assert.ok(field.b[left[c.seam]]!==0n&&field.b[right[c.seam]]!==0n);
  // The control: a kick of b on one of the two faces of that seam reaches both end faces after two steps.
  const face=new SphereField(chart).kickFace(left[c.seam]).step(THIRD).step(THIRD);
  assert.ok(ends.every(f=>face.b[f]!==0n));
}
// The cone on the instrument alone: Level 2, fully enrolled, one kick on face 0.
{
  const chart=chartOf(2,'full'),{left,right}=chart,field=new SphereField(chart).kickFace(0),ring=new Int32Array(chart.faces).fill(-1);
  ring[0]=0;
  for(let r=0,grew=true;grew;r++){
    grew=false;
    for(let i=0;i<left.length;i++)for(const [f,g] of [[left[i],right[i]],[right[i],left[i]]])if(ring[f]===r&&ring[g]<0){ring[g]=r+1;grew=true;}
  }
  for(let n=1;n<=8;n++){
    field.step(THIRD);
    assert.ok(field.b.every((value,f)=>(value!==0n)===(ring[f]<n)));
    assert.ok(field.E.every((value,i)=>value===0n||Math.min(ring[left[i]],ring[right[i]])<n));
    assert.ok(field.E.some((value,i)=>value!==0n&&Math.max(ring[left[i]],ring[right[i]])===n));
  }
  // The control: rings counted from another face. The kicked pentagon and its five seams then lie outside the cone.
  const wrong=study.coneRun(chart,[at(2,'full').signal_cone[2].face],other=>other.kickFace(0),{steps:1}).rows[0];
  assert.deepEqual([wrong[1],wrong[4],wrong[7]],[1,5,6]);
}
ok('theorem 6, the signal cone: after n steps from one kick, n = 1 to 8, no b lies outside ring n - 1, E lies on seams of those faces, and a seam with E reaches ring n; Levels 2 to 4, five kicks per chart');
ok('theorem 6, the front: b fills the ball from each kick of b on a face and from the pinned first seam kick; from the first seam between two hexagons the two fronts cancel on faces of the ball (2 of 10 after two steps on the fully enrolled charts, none on the Level 2 seeded chart)');

// ---------- Records inside the cone ----------
for(const [level,kind,kicks,pairs,atBound,atTwo,steppedPairs,steps,read] of RECORDS){
  const r=at(level,kind).records_inside_the_cone,{V,E,bridges}=at(level,kind).digest;
  assert.deepEqual([r.kicks,r.P2],[kicks,{pairs,pairs_beyond_the_bound:0,pairs_at_the_bound:atBound,pairs_at_two_gateways_at_the_bound:atTwo}]);
  assert.deepEqual([kicks,pairs],[E-bridges,2*kicks*(V-1)]);
  assert.ok(atTwo>0);
  if(level>2){assert.equal('P1' in r,false);continue;}
  assert.deepEqual([r.P1,steppedPairs],[{pairs:steppedPairs,steps,owner_steps_read:read,readings_before_the_step:0},kicks*(V-2)]);
  assert.deepEqual([r.coulomb_kick.owner,r.coulomb_kick.steps,r.coulomb_kick.steps_with_a_reading_moved],[0,8,0]);
  assert.ok(r.coulomb_kick.kicked_seams>0);
  if(kind==='full')assert.equal(r.bridge_kick,null);
  else assert.deepEqual([r.bridge_kick.kicked_seams,r.bridge_kick.steps,r.bridge_kick.steps_with_a_reading_moved],[1,8,0]);
}
assert.equal(RECORDS.reduce((sum,r)=>sum+r[3],0),154917868);
{
  // P1 and P2 a second way on the instrument alone, every tenth seam of Level 2 seeded: distances along the seams, rings across the seams
  // with two faces, and the readings of an owner on its seams and on the faces at its corners.
  const chart=chartOf(2,'seeded'),{owners,seamOfDart,left,right,seamA,seamB,nativeOfDart,faceOfNative}=chart,S=left.length;
  const neighbours=new Map(Array.from(owners,a=>[a,[]]));
  for(let i=0;i<S;i++){neighbours.get(seamA[i]).push(seamB[i]);neighbours.get(seamB[i]).push(seamA[i]);}
  const distance=from=>{const d=new Map([[from,0]]),queue=[from];for(let k=0;k<queue.length;k++)for(const b of neighbours.get(queue[k]))if(!d.has(b)){d.set(b,d.get(queue[k])+1);queue.push(b);}return d;};
  const rings=sources=>{
    const r=new Array(chart.faces).fill(-1);
    for(const f of sources)r[f]=0;
    for(let n=0,grew=true;grew;n++){grew=false;for(let i=0;i<S;i++)for(const [f,g] of [[left[i],right[i]],[right[i],left[i]]])if(r[f]===n&&r[g]<0){r[g]=n+1;grew=true;}}
    return r;
  };
  const corner=a=>[0,1,2].map(s=>faceOfNative[nativeOfDart[3*a+s]]),seamsOf=a=>[0,1,2].map(s=>seamOfDart[3*a+s]).filter(i=>i>=0);
  const early=(s,sources)=>{
    const ring=rings(sources),rho=new Map(Array.from(owners,a=>[a,Math.min(...corner(a).map(f=>ring[f]))])),field=new SphereField(chart).kickSeam(s);
    let count=0;
    for(let n=1;n<=Math.max(...rho.values());n++){
      field.step(THIRD);
      for(const a of owners)if(a!==seamA[s]&&a!==seamB[s]&&rho.get(a)>=n&&!(corner(a).every(f=>field.b[f]===0n)&&seamsOf(a).every(i=>field.E[i]===0n)))count++;
    }
    return {rho,count};
  };
  let kicks=0;
  for(let s=0;s<S;s+=10){
    if(left[s]===right[s])continue;
    kicks++;
    const {rho,count}=early(s,[left[s],right[s]]);
    assert.equal(count,0);
    for(const y of [seamA[s],seamB[s]]){const d=distance(y);for(const a of owners)if(a!==y)assert.ok(rho.get(a)<=d.get(a)>>1);}
  }
  assert.equal(kicks,37);
  // The control: rings counted from the face farthest from the kicked seam. Owners beside the seam then read before their step.
  const s=study.coneCases(chart)[3].seam,away=rings([left[s],right[s]]),far=away.indexOf(Math.max(...away));
  assert.ok(early(s,[far]).count>0);
}
ok('records inside the cone: for every kick of E on a seam with two faces, rho(X) <= floor(d(X, Y) / 2) for every owner X and each owner Y of the seam over all 154,917,868 pairs of Levels 1 to 4, and no reading of X is nonzero before step rho(X) + 1 over every pair of Levels 1 and 2, both enrollments');
ok('records inside the cone a second way: distances, rings and owner readings of this verifier on every tenth seam of Level 2 seeded; rings counted from another face find readings before their step; a kick on a bridge and a Coulomb kick move no reading');

// ---------- Theorem 7: the brackets and the support of one update ----------
for(const [level,kind,readings,nonzero,pairs] of BRACKETS){
  const b=at(level,kind).brackets,{E,F,bridges}=at(level,kind).digest;
  assert.deepEqual(b,{readings,generator_checks_wrong:0,nonzero_brackets:nonzero,brackets_other_than_C:0,
    nonzero_brackets_between_faces_two_or_more_rings_apart:0,ordered_pairs_of_faces_one_ring_apart:pairs,of_these_with_a_nonzero_bracket:pairs});
  // Two nonzero entries of C per seam with two faces, each read in both orders.
  assert.deepEqual([readings,nonzero],[E+F,4*(E-bridges)]);
}
for(const [level,kind,single,entries,using,inverseEntries,inverseUsing] of SLICES){
  assert.deepEqual(at(level,kind).update_support,{step:{readings_of_single_faces:single,entries_read:entries,entries_beyond_the_first_ring:0,readings_that_use_the_first_ring:using},
    inverse_step:{readings_of_single_faces:single,entries_read:inverseEntries,entries_beyond_the_first_ring:0,readings_that_use_the_first_ring:inverseUsing}});
  assert.ok(using>0&&inverseUsing>0);
}
{
  let row=0;
  for(const kind of KINDS)for(const t of at(4,kind).update_support_regions){
    const [pinKind,centre,radius,faces,wider,far,near,moved,movedInverse]=REGIONS[row++];
    assert.deepEqual([pinKind,t.centre,t.radius,t.faces,t.faces_with_the_first_ring],[kind,centre,radius,faces,wider]);
    assert.deepEqual([t.kicks_off_the_enlargement,t.kicks_off_the_enlargement_inverse],[{kicks:far,readings_of_the_region_moved:0},{kicks:far,readings_of_the_region_moved:0}]);
    // The control: kicks inside the first ring do move readings of the region.
    assert.deepEqual([t.kicks_off_the_region,t.kicks_off_the_region_inverse],[{kicks:near,readings_of_the_region_moved:moved},{kicks:near,readings_of_the_region_moved:movedInverse}]);
    assert.ok(moved>0&&movedInverse>0);
  }
  assert.equal(row,REGIONS.length);
}
ok('theorem 7, the brackets: generator_checks_wrong and brackets_other_than_C restate the definition of the bracket, C between a seam reading and a face flux and zero otherwise; no bracket joins faces two or more rings apart, and every pair of faces one ring apart has one; Levels 1 to 4');
ok('theorem 7, the support of one update: after one step or one inverse step every reading of a face is a combination of readings of that face and its first ring (all faces of Levels 1 to 3, four regions per chart on Level 4)');

// ---------- The registered step on hexagons ----------
for(const [level,centre,rings,radius,faces,seams,through,first] of PATCHES){
  const p=fresh.registered_step[level];
  assert.deepEqual([p.centre,p.rings_to_the_nearest_pentagon,p.radius,p.faces,p.seams,p.comparisons,p.comparisons_equal],[centre,rings,radius,faces,seams,13,13]);
  // From one kick at the centre the complete chart equals the patch while the cone stays inside it, and differs one step later.
  assert.deepEqual([p.complete_chart_equal_through_step,p.complete_chart_first_other_step],[through,first]);
  assert.deepEqual([through,first],[radius+1,radius+2]);
}
ok('the step equals ElectricField.step on fully enrolled patches of hexagons of Levels 2, 3 and 4: every seam and face after each of six steps and six inverse steps');

// ---------- Theorem 8: the current response ----------
const response=fresh.current_response;
assert.deepEqual([response.write_thirds,response.steps,response.step],['3',4,'1/3']);
assert.deepEqual(response.registered_electric_field_on_one_hexagon,{magnetic_by_step:ALONE.one_hexagon_alone.b,seam_changes_along_the_walk:new Array(6).fill('-76/81')});
{
  // The registered field on one hexagon, with the write made by the repair term of the shipped kernel.
  const hexagon=[1,2,3,4,5,6],registered=new ElectricField(hexagon.map((a,i)=>[a,hexagon[(i+1)%6]]),[hexagon]),stocks=new Map(hexagon.map(a=>[BigInt(a),0]));
  stocks.set(1n,6);
  assert.equal(showFraction(registered.compare(kernel,'repair',stocks,1,2,0).outward),'3');
  const before=hexagon.map((a,i)=>registered.read(a,hexagon[(i+1)%6])),magnetic=[];
  for(let k=0;k<4;k++){registered.step(THIRD);magnetic.push(showFraction([...registered.faces.values()][0].magnetic));}
  assert.deepEqual(magnetic,['-1','-4/3','-7/9','8/27']);
  assert.deepEqual(hexagon.map((a,i)=>showFraction(sub(registered.read(a,hexagon[(i+1)%6]),before[i]))),new Array(6).fill('-76/81'));
}
assert.deepEqual(Object.keys(response.levels),['1','3','4']);
for(const level of [1,3,4]){
  for(const [name,pin] of Object.entries(ALONE)){
    const r=response.levels[level][name];
    assert.deepEqual([r.magnetic_of_the_plus_face_by_step,r.plus.b,r.plus.flux,r.plus.seam_changes_along_the_walk,r.plus.change_of_the_written_seam],[pin.b,pin.b[3],pin.flux,pin.changes,pin.changes[0][0]]);
    assert.equal('minus' in r,false);
  }
}
for(const [level,rings] of [[3,5],[4,10]]){
  const r=response.levels[level].fully_enrolled_at_the_face_farthest_from_pentagons;
  assert.deepEqual([r.rings_to_the_nearest_pentagon,r.magnetic_of_the_plus_face_by_step,r.plus.b,r.minus.b,r.plus.corners,r.minus.corners],[rings,HONEYCOMB.b,HONEYCOMB.b[3],HONEYCOMB.minus,6,6]);
  assert.deepEqual([...r.plus.seam_changes_along_the_walk].sort(),[...HONEYCOMB.changes].sort());
  assert.equal(r.plus.change_of_the_written_seam,'-1108/729');
}
assert.deepEqual(response.levels[1].fully_enrolled_at_the_face_farthest_from_pentagons.magnetic_of_the_plus_face_by_step,['-1','-6/5','-191/405','10016/18225']);
assert.equal(response.levels[1].fully_enrolled_at_the_face_farthest_from_pentagons.rings_to_the_nearest_pentagon,1);
for(const [level,owners,slot,double,full,seeded,alone] of BIRTHS){
  const r=response.levels[level];
  assert.deepEqual(r.first_strict_birth,{owners,slot,double_at:double});
  for(const [name,[plusCorners,minusCorners,plus,minus,written]] of [['fully_enrolled_at_the_birth',full],['seeded_at_the_birth',seeded]]){
    const x=r[name];
    assert.deepEqual([x.owners,x.writer,x.plus.corners,x.minus.corners,x.plus.b,x.minus.b,x.plus.change_of_the_written_seam],[owners,double,plusCorners,minusCorners,plus,minus,written]);
    assert.equal(x.magnetic_of_the_plus_face_by_step[3],plus);
    // No complete chart returns the reading of one hexagon alone.
    assert.ok(plus!=='8/27'&&written!=='-76/81');
  }
  assert.deepEqual([r.seeded_plus_face_alone.plus.b,r.seeded_plus_face_alone.plus.change_of_the_written_seam,r.seeded_plus_face_alone.plus.distinct_seam_changes],[...alone,1]);
}
{
  // The same on the instrument alone: Level 3, fully enrolled, the seam between faces 42 and 24, written from owner 60 toward owner 49.
  const chart=chartOf(3,'full'),seam=91,plus=42,walk=[];
  assert.deepEqual([chart.seamA[seam],chart.seamB[seam],chart.left[seam],chart.right[seam]],[49,60,24,42]);
  for(let i=0;i<chart.left.length;i++)if(chart.left[i]===plus)walk.push([i,1n]);else if(chart.right[i]===plus)walk.push([i,-1n]);
  const run=(used,face,write,steps)=>{
    const field=new SphereField(used).kickSeam(seam,rational(write)),first=field.clone(),b=[];
    for(let k=0;k<steps;k++){field.step(THIRD);b.push(field.face(face));}
    return {b,changes:walk.map(([i,sign])=>{const change=sub(field.seam(i),first.seam(i));return showFraction(rational(sign*change.n,change.d));})};
  };
  const whole=run(chart,plus,-3,4),alone=run(restrictFaces(chart,[plus]),0,-3,4),replayed=run(restrictFaces(chart,[plus]),0,3,6);
  assert.deepEqual(whole.b.map(showFraction),HONEYCOMB.b);
  assert.deepEqual(whole.changes.sort(),['-1108/729','-347/729','-362/729','-362/729','-554/729','-554/729']);
  assert.deepEqual(alone.b.map(showFraction),['-1','-4/3','-7/9','8/27']);
  assert.deepEqual(alone.changes,new Array(6).fill('-76/81'));
  // The registered replay of row 5 prints the same six readings of one hexagon alone, written against the walk, to three decimals.
  assert.deepEqual(replayed.b.map(showFraction),['1','4/3','7/9','-8/27','-95/81','-308/243']);
  const replay=openWaveReplays.find(entry=>entry.row===5),camera=decodeCamera(JSON.parse(readFileSync(root+'docs/LSS/data/player-electric/'+replay.cut+'.json','utf8')));
  const shown=(await replay.load())(kernel,{camera}).flatMap(stage=>stage.rows).find(([label])=>label==='Steps 1 to 6')[1];
  assert.equal(shown,'1.000 · 1.333 · 0.778 · −0.296 · −1.173 · −1.267');
  assert.equal(replayed.b.map(x=>{const value=Number(x.n)/Number(x.d);return (value<0?'−':'')+Math.abs(value).toFixed(3);}).join(' · '),shown);
}
ok('theorem 8, one face alone: one hexagon returns -76/81 on its six seams and 8/27 after four steps, on Levels 1, 3 and 4, as ElectricField does with the write of the shipped kernel; one pentagon returns -152/135 and 16/45');
ok('theorem 8, the registered replay of row 5 prints the six readings of one hexagon alone, 1, 4/3, 7/9, -8/27, -95/81, -308/243, to three decimals');
ok('theorem 8, complete charts differ: the fully enrolled honeycomb returns 115/243 and -1108/729 on the written seam; the first strict births of Levels 1, 3 and 4 return the pinned fractions');

// ---------- Theorem 10: the merged step is the fully enrolled step under one constraint ----------
// The checks that the claim needs of a report of mergedStepRun. Throws on a chart where the claim fails.
function mergedHolds(m){
  assert.deepEqual([m.seams_with_other_faces,m.gateways_off_the_chart_between_two_faces,m.areas_that_differ,m.laplace_entries_that_differ],[0,0,0,0]);
  assert.deepEqual([m.kinetic_term,m.potential_term],[m.kinetic_term_on_the_fine_chart,m.potential_term_on_the_fine_chart]);
  assert.deepEqual([m.kicks_equal_after_projection,m.kicks_with_momentum_equal_to_the_flux_sum,m.steps_equal,m.steps_equal_as_embedded_fields,m.stray_readings_dropped],[m.steps,m.steps,m.steps,m.steps,0]);
}
for(const [level,seams,off,faces,fine,kinetic,potential,nonzero,differ] of MERGED){
  const m=at(level,'seeded').merged_step;
  mergedHolds(m);
  assert.deepEqual([m.steps,m.seams,m.gateways_off_the_chart,m.faces,m.fine_faces,m.kinetic_term,m.potential_term],[6,seams,off,faces,fine,kinetic,potential]);
  assert.equal(seams+off,3*20*4**level/2);
  // The control: the plain step of the fully enrolled chart on the embedded field is another map.
  assert.deepEqual(m.plain_fine_step,{gateways_off_the_chart_left_nonzero:nonzero,seams_that_differ_after_projection:differ,faces_that_differ_after_projection:0});
  assert.ok(nonzero>0&&differ>0);
}
assert.deepEqual(fresh.ring_seeds.map(s=>[s.level,s.seed]),RINGS.map(r=>[r[0],r[1]]));
fresh.ring_seeds.forEach((s,k)=>{
  const [,,V,E,F,bridges,hash,components,off,literalF,between,stray,potential,potentialFine]=RINGS[k],literal=s.abstained_rule;
  assert.deepEqual([s.chart.V,s.chart.E,s.chart.F,s.chart.bridges,s.chart.euler,s.chart.rank_C,s.chart.sha256],[V,E,F,bridges,2,F-1,hash]);
  assert.deepEqual([s.outside.components,s.outside.components_with_a_ring,s.outside.groups_enclosed_by_a_ring,s.outside.gateways_off_the_chart_between_two_faces],[components,1,1,0]);
  assert.deepEqual([s.conservation.steps_with_the_form_kept,s.conservation.steps_with_gauss_kept,s.conservation.restored_by_inverse_steps,s.conservation.steps_with_the_plus_form_kept],[12,12,true,0]);
  mergedHolds(s.merged_step);
  assert.equal(s.merged_step.gateways_off_the_chart,off);
  // The control: under the rule of abstained gateways alone the ring encloses a face of its own, and the claim fails there.
  assert.deepEqual([literal.chart.F,literal.chart.euler,literal.chart.face_classes_joined_by_seams,literal.chart.rank_C],[literalF,3,2,literalF-2]);
  assert.throws(()=>mergedHolds(literal.merged_step));
  assert.deepEqual([literal.merged_step.gateways_off_the_chart_between_two_faces,literal.merged_step.laplace_entries_that_differ,literal.merged_step.steps_equal,literal.merged_step.steps_equal_as_embedded_fields,literal.merged_step.stray_readings_dropped],[between,4,6,0,stray]);
  assert.deepEqual([literal.merged_step.potential_term,literal.merged_step.potential_term_on_the_fine_chart,literal.merged_step.areas_that_differ],[potential,potentialFine,0]);
  assert.equal(stray,6*between);
});
{
  // The claim on the instrument alone, by its documented calls: Level 2, registered seed.
  const chart=chartOf(2,'seeded'),fine=chartOf(2,'full'),map=refinement(chart,fine),draw=study.stream('verifier merged step');
  const field=new SphereField(chart).load(Array.from(chart.left,()=>study.pick(draw)),Array.from({length:chart.faces},()=>study.pick(draw)));
  assert.deepEqual([map.seam.length,map.off.length,map.face.length],[409,71,162]);
  for(let k=0;k<3;k++){
    const kicked=field.embed(fine,map).magneticKick(THIRD).project(chart,map),drifted=kicked.field.embed(fine,map).electricDrift(THIRD);
    field.step(THIRD);
    assert.ok(drifted.equals(field.embed(fine,map))&&kicked.stray===0);
    assert.ok(Array.from(map.off).every(g=>drifted.E[g]===0n));
  }
  const plain=field.embed(fine,map).step(THIRD);
  assert.ok(Array.from(map.off).some(g=>plain.E[g]!==0n));
}
ok('theorem 10: the merged step is the magnetic kick of the fully enrolled chart, the projection of b, then the electric drift, with every gateway off the chart left at zero; Levels 1 to 4 on the registered seed and seeds 211 and 131');
ok('theorem 10 in the dual variables: the areas add, the kinetic and the potential term are equal on both charts, and the momentum of a face is the flux sum of its native faces');

// ---------- Theorem 11: which local antisymmetric forms does the step keep ----------
assert.equal(study.PRIME,67108859);
for(let d=2;d*d<=study.PRIME;d++)assert.notEqual(study.PRIME%d,0);
assert.deepEqual(Object.keys(fresh.local_forms),['1','2']);
for(const [level,kind,readings,[unknowns,invariance,descent,kept,keptForms],[incidence,fluxPairs,seamPairs,wideInvariance,wideDescent,all,descentAlone,wideKept,wideKeptForms],weighted] of FORMS){
  const f=fresh.local_forms[level][kind],{E,F,bridges}=at(level,kind).digest,one={at_most:1,at_least:1,dimension:1};
  assert.deepEqual([f.prime,f.readings,f.bracket_entries_that_differ,f.two_form_entries_that_differ,f.gradients_moved_by_the_map],[67108859,readings,0,0,0]);
  assert.deepEqual([readings,incidence,2*fluxPairs],[E+F,2*E-bridges,at(level,kind).brackets.ordered_pairs_of_faces_one_ring_apart]);
  // The bracket, narrow class: the canonical bracket and nothing else, with or without the invariance, on all readings and on the reduced readings.
  assert.deepEqual(f.narrow.bracket,{unknowns,incidence:unknowns,flux_pairs:0,seam_pairs:0,invariance_equations:invariance,descent_equations:descent,canonical_bracket_solves_the_equations:true,
    on_all_readings:one,on_the_reduced_readings:one,with_descent_and_no_invariance:{modulo_the_prime:1,verified_exactly:1}});
  // The bracket, wide class: one dimension on the reduced readings. On all readings the seam pairings e with e C = 0 join it.
  assert.deepEqual(f.wide.bracket,{unknowns:incidence+fluxPairs+seamPairs,incidence,flux_pairs:fluxPairs,seam_pairs:seamPairs,invariance_equations:wideInvariance,descent_equations:wideDescent,
    canonical_bracket_solves_the_equations:true,on_all_readings:{at_most:all,at_least:all,dimension:all},on_the_reduced_readings:one,
    with_descent_and_no_invariance:{modulo_the_prime:descentAlone,verified_exactly:descentAlone},seam_pairings_that_commute_with_every_circulation:{modulo_the_prime:all-1,verified_exactly:all-1}});
  assert.equal(all>1,kind==='seeded');
  // The two-form on states: one dimension in both classes, spanned by the weights C A^-1. The weights C do not solve it.
  for(const [part,equations,forms] of [[f.narrow.two_form,kept,keptForms],[f.wide.two_form,wideKept,wideKeptForms]])
    assert.deepEqual(part,{invariance_equations:equations,weighted_form_solves_the_equations:true,unweighted_form_solves_the_equations:false,forms_kept_modulo_the_prime:forms,
      forms_that_vanish_on_the_reduced_space:{modulo_the_prime:forms-1,verified_exactly:forms-1},at_most:1,at_least:1,dimension:1});
  assert.deepEqual([f.two_form_pair_with_canonical_zero.canonical,f.two_form_pair_with_canonical_zero.weighted],['0',weighted]);
}
{
  // The control: a map that is no step. Halving every seam row of the step leaves no local bracket.
  const chart=chartOf(1,'seeded'),S=chart.left.length;
  const damped=study.localForms(chart,{alter:columns=>columns.map(column=>column.map(([i,x])=>[i,i<S?rational(x.n,2n*x.d):x]))});
  assert.deepEqual([damped.bracket_entries_that_differ,damped.narrow.bracket.on_all_readings,damped.narrow.bracket.on_the_reduced_readings.at_most,damped.narrow.bracket.canonical_bracket_solves_the_equations],[404,{at_most:0,at_least:0,dimension:0},0,false]);
  assert.ok(damped.gradients_moved_by_the_map>0&&damped.two_form_entries_that_differ>0);
}
ok('theorem 11, brackets of readings: with seam-face incidences alone the step keeps the canonical bracket and no other (dimension 1 on all readings and on the reduced readings; Levels 1 and 2, both enrollments)');
ok('theorem 11, the wide class: dimension 1 on the reduced readings; on all readings 146 and 913 on the seeded charts and 1 on the fully enrolled charts');
ok('theorem 11, two-forms on states: dimension 1 in both classes, spanned by the weights C A^-1; the weights C fail the equations');

// ---------- Controls that must fail ----------
// The conservation check of this verifier: the form read with the areas of `chart` over four steps of a field that steps on `stepping`.
function formKept(chart,stepping,h=THIRD){
  const draw=study.stream('verifier control'),field=new SphereField(stepping).load(Array.from(chart.left,()=>study.pick(draw)),Array.from({length:chart.faces},()=>study.pick(draw)));
  const read=()=>{const view=new SphereField(chart);view.den=field.den;view.E=field.E;view.b=field.b;return view.form(h);},first=read();
  for(let k=0;k<4;k++){field.step(THIRD);if(!same(read(),first))return false;}
  return true;
}
// The Gauss check of this verifier: every sum of the outward readings of an owner over two steps.
function gaussKept(chart){
  const draw=study.stream('verifier control'),field=new SphereField(chart).load(Array.from(chart.left,()=>study.pick(draw)),Array.from({length:chart.faces},()=>study.pick(draw))),first=field.gauss();
  for(let k=0;k<2;k++){field.step(THIRD);if(!field.gauss().every((g,i)=>same(g,first[i])))return false;}
  return true;
}
for(const [level,kind,declared,sum] of UNIT){
  const chart=chartOf(level,kind),pentagon=chart.corners.indexOf(5),altered={...chart,corners:Int32Array.from(chart.corners,(k,f)=>f===pentagon?6:k)};
  assert.equal(formKept(chart,chart),true);
  assert.equal(formKept(chart,altered),false);
  assert.throws(()=>chartHolds(chartDigest(altered)));
  const r=fresh.controls.unit_area_on_a_pentagon[level][kind];
  assert.deepEqual([r.face,r.steps,r.form_with_chart_areas,r.steps_with_that_form_kept,r.altered_area_sum,r.half_the_owners],[pentagon,4,declared,0,sum,String(10*4**level)]);
  assert.notEqual(r.form_with_chart_areas_after,declared);
  // A step with other positive areas keeps the form read with those areas: the conserved form does not select the areas.
  assert.equal(r.steps_with_the_altered_form_kept,4);
  assert.equal(formKept(altered,altered),true);
}
ok('control: unit area on one pentagon breaks the conservation check and the area sum, Levels 1 to 3, both enrollments');
for(const [level,euler,differ] of [[1,17,54],[2,70,236],[3,249,859],[4,886,3098]]){
  const d=chartDigest(sphereChart({level,merge:false})),[,,V,E]=CHARTS[2*level-2],pin=fresh.controls.no_merge_step[level];
  assert.deepEqual([d.V,d.E,d.F,d.euler],[V,E,10*4**level+2,euler]);
  assert.deepEqual([pin.V,pin.E,pin.F,pin.euler],[d.V,d.E,d.F,d.euler]);
  assert.throws(()=>chartHolds(d),/Euler/);
  // The corner identity fails where a gateway that is no seam parts two faces.
  assert.deepEqual(pin.corner_identity,{nonzero_entries_of_T_T:at(level,'full').checks.stability.corner_identity.nonzero_entries_of_T_T,entries_that_differ:differ});
}
{
  // The conservation check does not see the missing merge. Euler does.
  const unmerged=sphereChart({level:1,merge:false});
  assert.equal(formKept(unmerged,unmerged),true);
}
ok('control: a chart with no merge step fails Euler (V - E + F = 17, 70, 249 and 886 on Levels 1 to 4) and the corner identity (54, 236, 859 and 3,098 entries)');
for(const level of [1,2,3,4])for(const kind of KINDS)assert.equal(at(level,kind).conservation.steps_with_the_plus_form_kept,0);
assert.equal(formKept(chartOf(2,'seeded'),chartOf(2,'seeded'),rational(-1,3)),false);
assert.equal(formKept(chartOf(2,'full'),chartOf(2,'full'),rational(-1,3)),false);
ok('control: the form with +h in place of -h is kept at no step');
{
  const d=chartDigest(sphereChart({level:6,merge:'abstained'})),pin=fresh.controls.abstained_rule_level_6;
  assert.deepEqual([d.V,d.E,d.F,d.euler,d.face_classes_joined_by_seams,d.rank_C,d.area_sum],[81703,108014,26314,3,2,26312,'40960']);
  assert.deepEqual([pin.V,pin.E,pin.F,pin.euler,pin.face_classes_joined_by_seams,pin.rank_C],[d.V,d.E,d.F,d.euler,d.face_classes_joined_by_seams,d.rank_C]);
  assert.throws(()=>chartHolds(d),/Euler/);
  assert.deepEqual(pin.corner_identity,{nonzero_entries_of_T_T:184004,entries_that_differ:4});
}
ok('control: merging across abstained gateways alone fails Euler on Level 6 (26,314 groups, V - E + F = 3, two classes of faces) and the corner identity (4 entries)');
{
  // A chart with the two faces of one seam exchanged: its row of C changes sign.
  const chart=chartOf(2,'seeded'),seam=chart.left.findIndex((l,i)=>l!==chart.right[i]),left=Int32Array.from(chart.left),right=Int32Array.from(chart.right);
  [left[seam],right[seam]]=[right[seam],left[seam]];
  const mutant={...chart,left,right};
  assert.deepEqual([study.gaussClosure(chart),gaussKept(chart)],[0,true]);
  assert.ok(study.gaussClosure(mutant)>0);
  assert.equal(gaussKept(mutant),false);
}
ok('control: one seam with its two faces exchanged breaks D C = 0 and the Gauss check');
{
  const tampered=structuredClone(fresh);
  tampered.levels[4].seeded.digest.V++;
  assert.throws(()=>assert.deepEqual(saved.levels,tampered.levels));
  assert.notEqual(study.documentText({...head,...tampered}),savedText);
}
ok('control: a result with one altered count differs from the saved file');

// ---------- The tool ----------
const tool=fileURLToPath(new URL('sphere-field.mjs',import.meta.url)),run=(...args)=>spawnSync(process.execPath,[tool,...args],{encoding:'utf8',maxBuffer:1<<26,timeout:60000});
const folder=mkdtempSync(join(tmpdir(),'ldc-sphere-field-'));
try{
  const help=run('--help');
  assert.equal(help.status,0);
  for(const phrase of ['Usage: node tools/sphere-field.mjs','--level L','--seed S','--full','--steps N','--export FILE','--out FILE','--help','no reading of a clock','no calibrated energy','diagnostic of the computation'])
    assert.ok(help.stdout.includes(phrase),'The help text lacks: '+phrase);
  const one=run('--level','1');
  assert.equal(one.status,0);
  assert.equal(one.stdout,study.documentText({...study.documentHead(),level:1,enrollment:'seeded',...at(1,'seeded')}));
  const exported=join(folder,'chart.json'),written=join(folder,'out.json'),two=run('--level','2','--full','--export',exported,'--output',written);
  assert.deepEqual([two.status,two.stdout],[0,'']);
  assert.equal(createHash('sha256').update(readFileSync(exported)).digest('hex'),CHARTS[3][7]);
  assert.equal(readFileSync(written,'utf8'),study.documentText({...study.documentHead({full:true}),level:2,enrollment:'full',...at(2,'full')}));
  assert.equal(JSON.parse(readFileSync(written,'utf8')).source.seed,null);
  const ring=JSON.parse(run('--level','2','--seed','211','--steps','3').stdout);
  assert.deepEqual([ring.source.seed,ring.digest.V,ring.digest.E,ring.digest.F,ring.digest.sha256,ring.conservation.steps,ring.conservation.steps_with_the_form_kept,ring.merged_step.steps_equal_as_embedded_fields],['211',312,414,104,RINGS[0][6],3,3,6]);
  // A chart with no seam between two faces: on Level 2 with seed 595 owner 0 has no enrolled gateway. The cone runs the three kicks of b alone.
  const alone=run('--level','2','--seed','595');
  assert.equal(alone.status,0);
  const lone=JSON.parse(alone.stdout);
  assert.deepEqual([lone.digest.V,lone.digest.E,lone.digest.F,lone.digest.bridges,lone.digest.largest_face.corners,lone.checks.stability.gershgorin_bound,lone.checks.stability.corner_identity.entries_that_differ,lone.records_inside_the_cone.kicks],[1,0,1,0,960,'0',0,0]);
  assert.deepEqual(lone.signal_cone.map(c=>c.kick),['b on face 0','b on the largest face','b on the face farthest from face 0']);
  assert.ok(lone.signal_cone.every(c=>c.rows.every(([,withB,ball,,withE,,,outside])=>withB===1&&ball===1&&withE===0&&outside===0)));
  for(const args of [['--level','9'],['--level','x'],['--level','1','--steps','0'],['--level','1','--seed','-1'],['--level','1','--seed','18446744073709551616'],['--full'],['--seed','5'],['--export',exported],
    ['--level','1','--full','--seed','3'],['--level','1','--bogus'],['--level','1','--out',written,'--output',written],['--level','1','--out',join(folder,'missing','out.json')]]){
    const refused=run(...args);
    assert.equal(refused.status,2,'The tool accepts '+args.join(' '));
    assert.match(refused.stderr,/ Use --help\.\n/);
    assert.equal(refused.stdout,'');
  }
  const stepped=run('--level','5','--steps','3');
  assert.deepEqual([stepped.status,stepped.stdout],[1,'']);
  assert.match(stepped.stderr,/Exact stepping covers Levels 1 to 4/);
}finally{rmSync(folder,{recursive:true,force:true});}
ok('tools/sphere-field.mjs: --help, one level equal to the study, --export and --output, another seed with --steps, a chart with no seam between two faces (Level 2, seed 595), and the refusals with their exit codes');
console.log('Verified the sphere field: sixteen charts, eleven exact statements, the corner identity, the records inside the cone, the registered step and the controls that must fail.');
