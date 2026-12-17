// The caveats that readers of a result need, each on the surfaces that must carry it. A caveat that is
// removed or reworded away from its meaning fails this check.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const text=path=>readFileSync(new URL(path,root),'utf8').replace(/\s+/g,' ');
const help=tool=>spawnSync(process.execPath,[fileURLToPath(new URL('tools/'+tool,root)),'--help'],{encoding:'utf8'}).stdout.replace(/\s+/g,' ');
// [what the caveat says, where it must appear, the words that carry it]
const caveats=[
  ['records order events and are no elapsed time','README.md',/Journal versions, service ranks and replay steps order records\. A duration needs a named calibrated clock\./],
  ['records order events and are no elapsed time','ARCHIVE.md',/Journal versions, service ranks and replay steps order records\. A duration needs a named calibrated clock\./],
  ['records order events and are no elapsed time','docs/archived-player.html',/Versions, ranks and replay steps order records\. They are no elapsed time\./],
  ['two observers have no common version','README.md',/two observers have no common version/],
  ['two observers have no common version','ARCHIVE.md',/two observers have no common version/],
  ['two observers have no common version','tools/sphere-study.mjs --help',/Two observers have no common version/],
  ['a cut certifies an observer through one version','ARCHIVE.md',/The readers refuse a later version\./],
  ['a journal supplies neither range nor bearing','docs/LSS/player-camera.js',/The journal supplies neither physical range nor bearing\./],
  ['a journal supplies neither range nor bearing','docs/LSS/player-far-journal.js',/The journal supplies neither physical range nor bearing\./],
  ['a census belongs to no single observer','README.md',/is a census of the replay\. No single observer holds it\./],
  ['a census belongs to no single observer','ARCHIVE.md',/is a census of the replay\. No single observer holds it\./],
  ['a census belongs to no single observer','docs/archived-player.html',/a census of the replay, which no single observer holds/],
  ['a census belongs to no single observer','docs/ensembles.html',/tallies of the whole patch, and no single observer holds them/],
  ['a census belongs to no single observer','docs/LSS/sphere-study.js',/No single observer holds that census/],
  ['a chart measures no range and no clock','ARCHIVE.md',/It is an auxiliary description and measures no range and no clock\./],
  ['a chart measures no range and no clock','docs/LSS/player-causal.js',/It is an auxiliary description of the order and measures no range and no clock\./],
  ['a chart measures no range and no clock','tools/causal-set.mjs',/supplies one common time to all owners and measures no range or clock/],
  ['the number of chart directions is no dimension of space','ARCHIVE.md',/The number of directions belongs to the chart and is no reading of the dimension of space\./],
  ['the number of chart directions is no dimension of space','AGENTS.md',/the number of chart directions is no reading of the dimension of space/],
  ['the number of chart directions is no dimension of space','docs/LSS/player-causal.js',/The number of chart directions belongs to the chart and is no reading of the dimension of space\./],
  ['a search that finds no chart proves nothing','ARCHIVE.md',/a search that finds no chart with fewer proves nothing/],
  ['a search that finds no chart proves nothing','docs/LSS/player-causal.js',/A failed search is no proof\./],
  ['a search that finds no chart proves nothing','docs/LSS/sphere-study.js',/A failed search is no proof\./],
  ['a search that finds no chart proves nothing','ENGINE.md',/A search that finds no chart proves nothing\./],
  ['a bound on the margin excludes no smaller margin','ARCHIVE.md',/a chart with a smaller margin is not excluded/],
  ['a bound on the margin excludes no smaller margin','ENGINE.md',/A chart with a smaller positive margin is not excluded\./],
  ['the agreement of observers follows from the journal rule','tools/consensus.mjs --help',/follows from the journal rule, which copies records\. It is a property of the replay and no independent measurement\./],
  ['the agreement of observers follows from the journal rule','ENGINE.md',/The agreement follows from the journal rule, which copies records\. It is a property of the replay and no independent measurement\./],
  ['no single observer holds the table of separations','tools/consensus.mjs --help',/no single observer holds that table/],
  ['a chart measures no range and no clock','tools/consensus.mjs --help',/Its time is no clock, its distances are no measured ranges and the number of its directions is no measured dimension\./],
  ['the number of chart directions is no dimension of space','ENGINE.md',/The number of directions of a chart is no measured dimension\./],
  ['neither chart of a complete sphere keeps every pair','ENGINE.md',/Neither chart keeps every pair\./],
  ['the field description in three directions is a result the collider does not replay','ENGINE.md',/The collider has no replay of those instruments\./],
  ['the agreement of observers follows from the journal rule','tools/rulers.mjs --help',/The agreement follows from the journal rule and is no independent measurement\./],
  ['the number of chart directions is no dimension of space','tools/rulers.mjs --help',/They are no reading of the dimension of space\./],
  ['the number of chart directions is no dimension of space','docs/LSS/record-rulers.js',/They are no (\/\/ )?reading of the dimension of space\./],
  ['a version is no elapsed time','tools/rulers.mjs --help',/A version counts one observer's own records and is no elapsed time\./],
  ['the rulers have no unit of time','ENGINE.md',/The law fixes no duration for a version, so neither ruler has a unit of time/],
  ['a chain needs journals of its length','ENGINE.md',/the reader refuses a chain that this bound does not cover/],
  ['the rulers read no limiting speed','ENGINE.md',/The reader identifies no signal and has no calibrated clock, so it reads no limiting speed\./],
  ['the rulers read no limiting speed','tools/rulers.mjs --help',/The reader identifies no signal and reads no limiting speed\./],
  ['the six sides belong to the wiring','ENGINE.md',/The six sides are a property of the wiring that stores the records/],
  ['the chain range belongs to its chain length','tools/rulers.mjs --help',/rho belongs to its T and is a range only for chains long against the separation\./],
  ['a bearing of a chart is no bearing in space','ENGINE.md',/a bearing of a chart is no bearing in space/],
  ['a particle name is a lead','ARCHIVE.md',/The points order the next measurements and estimate no probability\./],
  ['a particle name is a lead','docs/standard-model.html',/It gives no probability, and even a 5 would still need a species test\./],
  ['the detector draws from seed and trial','ARCHIVE.md',/Two settings with the same click probability return identical records under one seed\./],
  ['the detector draws from seed and trial','tools/observe.mjs --help',/Two settings with the same click probability therefore return identical records under one seed\./],
  ['the detector measures no range','tools/observe.mjs --help',/It measures no range, bearing or elapsed time\./],
  ['a supplied part is named with the result','README.md',/that the experimenter supplies is named with the result, and the result is about that apparatus/],
  ['a supplied part is named with the result','ARCHIVE.md',/that the experimenter supplies is named with the result, and the result is about that apparatus/],
  ['the settlement rim is the rim of the registered runs','tools/settle.mjs --help',/The registered runs settle with a rim of 96 gateways/],
  ['the settlement rim is the rim of the registered runs','ENGINE.md',/The registered runs settle a region with a rim of 96 gateways beyond the reported radius/],
  ['the release leaves these out','CHANGELOG.md',/### What the version leaves out/],
  ['no identity is established by charge alone','README.md',/No candidate has passed all seven admission tests/],
  ['the comparison that selects de Sitter space is open','README.md',/Lapse and light time at two radii would select it over flat space, and that comparison is open\./],
  ['the charts supply no ruler and no duration','README.md',/The charts supply no ruler and no duration of their own/],
  ['every consistent solution is a valid universe; no uniqueness is claimed','README.md',/Every consistent solution is a valid universe, and OPH claims no uniqueness\./],
  ['level 202 is the hypothesis, indistinguishability is the claim','README.md',/The hypothesis also says that ours is the sphere split 202 times.*are what observers recover, and they work\. OPH does not prove that we live in that sphere; it shows that the holographic world emerging there would be indistinguishable, to its observers, from ours\./],
  ['de Sitter is proved given a ruler and a clock; that they are the instruments\' own awaits a proof','README.md',/Given a ruler and a clock, the growing ball is the static patch of four-dimensional de Sitter space \(proved\); that these are the ruler and clock of the observers. own instruments awaits a formal proof\./],
  ['Einstein in ten frames by theorem; free rulers and clocks are an open premise','README.md',/Read in ten frames, that balance gives Einstein.s equation by theorem.*The same reading with free rulers and clocks in ten frames is an open premise\./],
  ['the cosmological constant is compared with its mismatches','README.md',/comes out 1\.7 percent below the Planck satellite.s value; the Dark Energy Spectroscopic Instrument \(DESI\) fit wants a vacuum 4\.3 standard deviations stronger, and the distance ladder a faster expansion/],
  ['two numbers come from observation','README.md',/Two numbers come from observation: the distances of galaxies and the ages of stars select the 202 splits, and the electromagnetic coupling sets the area of a cell\./],
  ['every consistent solution is a valid universe; no uniqueness is claimed','docs/LSS/v5-story.js',/Every consistent solution is a valid universe, and OPH claims no uniqueness\./],
  ['level 202 is the hypothesis, indistinguishability is the claim','docs/LSS/v5-story.js',/The hypothesis also says that ours is the sphere split 202 times.*are what observers recover, and they work\. OPH does not prove that we live in that sphere; it shows that the holographic world emerging there would be indistinguishable, to its observers, from ours\./],
  ['de Sitter is proved given a ruler and a clock; that they are the instruments\' own awaits a proof','docs/LSS/v5-story.js',/Given a ruler and a clock, the growing ball is the static patch of four-dimensional de Sitter space \(proved\); that these are the ruler and clock of the observers. own instruments awaits a formal proof\./],
  ['Einstein in ten frames by theorem; free rulers and clocks are an open premise','docs/LSS/v5-story.js',/Read in ten frames, that balance gives Einstein.s equation by theorem.*The same reading with free rulers and clocks in ten frames is an open premise\./],
  ['the cosmological constant is compared with its mismatches','docs/LSS/v5-story.js',/comes out 1\.7 percent below the Planck satellite.s value; the Dark Energy Spectroscopic Instrument \(DESI\) fit wants a vacuum 4\.3 standard deviations stronger, and the distance ladder a faster expansion/],
  ['two numbers come from observation','docs/LSS/v5-story.js',/Two numbers come from observation: the distances of galaxies and the ages of stars select the 202 splits, and the electromagnetic coupling sets the area of a cell\./],
  ['layer 2 on this sphere is a hypothesis','docs/LSS/v5-story.js',/That they form on this sphere is our hypothesis/],
  ['the hologram grows one shell per tick of the observer\'s own clock','docs/LSS/v5-story.js',/Play runs that observer.s own clock: each tick adds the shell of reports that first reached it at that count/],
  ['native observers have no goals and no experience','docs/LSS/v5-story.js',/all by the same rule, with no goals and no experience/],
  ['records of named observers, never the state','AGENTS.md',/IT.S NEVER ABOUT THE STATE, IT.S ALWAYS ABOUT WHAT OBSERVERS MEASURE, COMPARE AND RECORD/],
  ['records of named observers, never the state','README.md',/The state of the simulator serves derivation and audit and is no reading\./],
  ['records of named observers, never the state','ARCHIVE.md',/The state of the simulator serves derivation and audit and is no reading\./],
];
const missing=[];
for(const [meaning,where,words] of caveats){
  const body=where.endsWith(' --help')?help(where.split(' ')[0].replace('tools/','')):text(where);
  if(!words.test(body))missing.push(where+': '+meaning);
}
assert.deepEqual(missing,[],'A caveat is missing.');
console.log('Verified '+caveats.length+' caveats on the pages, tools and documents that carry them.');
