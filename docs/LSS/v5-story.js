// What the Collider shows, in the words of the project: the head of the player, the panel
// "What am I looking at?" and one plain sentence for each view. Static HTML for
// tools/site-pages.mjs and the browser.
const THEORY='https://github.com/FloatingPragma/observer-patch-holography';
const link=(href,text)=>`<a href="${href}">${text}</a>`;

const lede='The screen is a sphere of native observers, the echosahedra: icosahedral cells with twelve ports that all run one fixed repair rule, the reciprocal seam law. A patch of the settled sphere holds an observer’s history. From these records observers reconstruct a ball of space around themselves and one shared spacetime.';

// The five parts of the story, in the order of telling, each with the views that show it.
const parts=[
  ['Layer 1 computes the laws',
    'Native observers read, compare, repair and write, all by the same rule, with no goals and no experience. The sphere starts uniformly random, which is to say from nothing, and what their repairs leave standing are the laws of physics.',
    [['./?mode=screen','Watch the repairs'],['instruments.html','Try one contact']]],
  ['A patch is a history',
    'News travels one contact per round, so the journal of an observer fills the patch around it, and on a fine screen that history reads as a quantum field in two space dimensions and one time. Seven observers of the level 202 sphere recover all their journals from comparisons on the surface alone.',
    [['evidence.html#first-reports','Seven recovered histories'],['observer-records.html','Observer 0']]],
  ['The patches hold a shared world',
    'Each observer works out one count of its own and three coordinates for every report: a ball of space around itself, in one order of events that observers share wherever they can compare. When the boundary of a ball is full, more entropy inside leaves less boundary around the same volume, and that is gravity.',
    [['./?mode=world&amp;view=sky','The reconstructed space'],['./?mode=world&amp;view=order','The order of events'],[THEORY+'/blob/main/paper/recovering_observer_spacetime_and_einstein_dynamics_from_overlap_consistency.pdf','Gravity: the spacetime paper ↗']]],
  ['Layer 2 lives in that world',
    'On stable laws lasting patterns build up: stars, planets, plants, animals, humans, each a patch of very many cells that acts as one observer. That they form on this sphere is our hypothesis, and the Collider shows where it starts: pairs of unlike charges that an observer can tell apart at arbitrarily late visits.',
    [['particles-leptons.html#paired-lines','352 pairs of charges'],['standard-model.html','Standard Model candidates']]],
  ['The universe reads itself into existence',
    'The basic equation is self-reference, T(U) = U: recover the rules of a universe from its own records, run them, and the same universe comes out, builders included. Every consistent solution is a valid universe. The hypothesis is that ours is the sphere split 202 times, built by advanced layer 2 observers, future humans from where we stand: the cell, the law and the size of the sphere are what observers recover, and they work. OPH does not prove that we live in that sphere; it shows that the holographic world emerging there would be indistinguishable, to its observers, from ours.',
    [[THEORY+'#the-story','The whole story ↗']]],
];

// The views that run on the static page frame carry no switch state: the script sets it.
export const modes=screen=>`<nav class="world-switch" aria-label="Player mode"><a href="./?mode=world"${screen?'':' aria-current="page"'}>Holographic world</a><a href="./?mode=screen"${screen?' aria-current="page"':''}>Native screen</a></nav>`;

export const about=`<details class="story-about" id="about"><summary>What am I looking at?</summary>
<ol>${parts.map(([title,text,links])=>`<li><h2>${title}</h2><p>${text}</p><p class="story-links">${links.map(([href,label])=>link(href,label)).join('')}</p></li>`).join('')}</ol></details>`;

export const storyHead=`<header class="story-head"><div class="story-top"><div class="v5-title"><p class="v5-kicker">A universe that its own observers read into existence</p><h1>Holographic world</h1></div>${modes(false)}</div>
<p class="story-lede">${lede}</p>
${about}</header>`;

// One sentence for each view of Holographic world.
export const viewNotes={
  replays:'Named experiments. Two detectors forecast what a third one reads, and the forecast meets a fresh simulated reading.',
  sky:'Each dot is a report that reached the chosen observer, placed by counts of arrivals alone. Play lets the reports come in.',
  order:'Seven observers, each with its own count. The strips show which records can have come before or after the selected one.',
  track:'One unit released among seven detectors. The trail is its mean position in the reconstructed space, over many simulated releases.',
  pair:'Two units released from opposite ends. Compare how often two detectors fire together with independent single releases.',
  spectrum:'Waves prepared on a chain of detectors. The dots are measured frequencies, the curves are the prediction of the law.',
  fields:'Places in the archive where one unit kept its charge through four readings in a row.',
  search:'How well the reconstruction predicts readings that were held back, with the controls that should fail.',
  catalogue:'Particles that pass all seven admission tests belong here. Candidates are listed under Particles.',
};

// Open the panel for a link to #about, on load and from a link on the page itself.
export function openAbout(){
  const panel=document.getElementById('about');
  const show=()=>{if(panel&&location.hash==='#about'){panel.open=true;panel.scrollIntoView({block:'nearest'});}};
  addEventListener('hashchange',show);
  show();
}
