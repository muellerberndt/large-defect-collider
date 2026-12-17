// What the Collider shows, in the words of the project: the head of the player, the panel
// "What am I looking at?" and one plain sentence for each view. Static HTML for
// tools/site-pages.mjs and the browser.
const THEORY='https://github.com/FloatingPragma/observer-patch-holography';
const link=(href,text)=>`<a href="${href}">${text}</a>`;

const PAPER=THEORY+'/blob/main/paper/';
const lede='Native observers, icosahedral cells called echosahedra, run one fixed repair rule on the screen, the reciprocal seam law. Each observer’s patch is its history, read as its own quantum field in two space dimensions and one time. From the same records it builds a ball of space, shell by shell on its own clock; the screen is its horizon, and gravity follows because the inside must fit on the surface.';

// The five parts of the story, in the order of telling, each with the views that show it.
const parts=[
  ['The universe reads itself into existence',
    'The basic equation of Observer Patch Holography (OPH) is self-reference, T(U) = U: observers work out the rule behind their records and build the machine that computes the same history, themselves included. Every consistent solution is a valid universe, and OPH claims no uniqueness. It shows one complete and consistent solution, and the Collider runs its law and reads its records.',
    [[THEORY+'#the-story','The whole story ↗'],[THEORY+'#what-oph-claims','What OPH claims ↗']]],
  ['Layer 1 computes the laws',
    'Native observers read, compare, repair and write, all by the same rule, with no goals and no experience. Each echosahedron has twelve ports, three of them gateways to its neighbours. The sphere starts uniformly random, which is to say from nothing, and repairs until nothing is left to repair. What the repairs leave standing are the laws of physics. Whatever order the repairs run in, one history comes out, and twelve faithful port answers leave exactly one algebra of forces, su(3) ⊕ su(2) ⊕ u(1), that of the Standard Model; both are proved. The Collider shows where particles start: pairs of unlike charges that an observer can tell apart at arbitrarily late visits.',
    [['./?mode=screen','Watch the repairs'],['instruments.html','Try one contact'],['particles-leptons.html#paired-lines','352 pairs of charges'],['standard-model.html','Standard Model candidates']]],
  ['The patch is a history with a quantum field',
    'News travels one contact per round, so after k rounds an observer’s journal holds exactly the cells within k contacts: the patch around it, whose edge is the light cone. Each observer’s history is described as its own quantum field in two space dimensions and one time, and the chances of its records obey Born’s rule. All observers share one order of cause and effect, and the facts are what they agree on wherever their records compare. Seven observers of the level 202 sphere recover all their journals, 1,594,628,602 entries, from comparisons on the surface alone.',
    [['evidence.html#first-reports','Seven recovered histories'],['./?mode=world&amp;view=order','The order of events'],['observer-records.html','Observer 0'],[PAPER+'reality_as_consensus_protocol.pdf','Reality as a Consensus Protocol ↗']]],
  ['The holographic ball, de Sitter and gravity',
    'Two readings of the field on a patch supply a third direction, so each observer builds a ball of space from the inside out, growing out of its own frame as its clock ticks. Shell k holds the reports that first reached it at tick k; range is a round trip timed on its own clock, bearing is the direction of arrival. The screen bounds every ball, so it is every observer’s horizon, and the cosmological constant is Λ = 12π/A for a screen of area A. Given a ruler and a clock, the growing ball is the static patch of four-dimensional de Sitter space (proved); that these are the ruler and clock of the observers’ own instruments awaits a formal proof. The ball holds no more than fits on its two-dimensional surface, so gravity is necessary: where entropy goes in at fixed volume, the boundary pays in area and volumes contract. Read in ten frames, that balance gives Einstein’s equation by theorem, with G = 1/(4η) for η the entropy per unit area. On the level 202 records a calibrated reader finds entropy and area balanced, and at fixed volume the area contracts as forecast, −0.0975 against −0.0968. The same reading with free rulers and clocks in ten frames is an open premise.',
    [['./?mode=world&amp;view=sky','The ball, shell by shell'],[PAPER+'recovering_observer_spacetime_and_einstein_dynamics_from_overlap_consistency.pdf','Recovering Observer Spacetime and Einstein Dynamics from Overlap Consistency ↗']]],
  ['Layer 2 and level 202',
    'On stable laws lasting patterns build up: stars, planets, plants, animals, humans, each a patch of very many cells that acts as one observer, shaped by natural selection from the ground up. That they form on this sphere is our hypothesis. The hypothesis also says that ours is the sphere split 202 times, built by advanced layer 2 observers, future humans from where we stand; the cell, the law and the size of the sphere are what observers recover, and they work. OPH does not prove that we live in that sphere; it shows that the holographic world emerging there would be indistinguishable, to its observers, from ours. Two numbers come from observation: the distances of galaxies and the ages of stars select the 202 splits, and the electromagnetic coupling sets the area of a cell. The cosmological constant then comes out 1.7 percent below the Planck satellite’s value; the Dark Energy Spectroscopic Instrument (DESI) fit wants a vacuum 4.3 standard deviations stronger, and the distance ladder a faster expansion than the 66.79 km/s/Mpc it gives with Planck’s share of matter.',
    [[THEORY+'#what-oph-claims','Claims and mismatches ↗']]],
];

const figureAlt='Schematic of Observer Patch Holography. Left: the holographic screen, the level 202 sphere of area A, covered with native observers, icosahedral cells that read, record and act. Two overlapping observer patches, P and Q, each hold their observer’s history, described as its own quantum field in two space dimensions and one time; where they overlap, shared records become shared facts. Right: the subjective view of P, an inside-out ball whose numbered shells are the reports that first reached P at each tick of its own clock. Range is a round trip timed on P’s clock and bearing is the direction of arrival. The outer boundary is the screen, the horizon of a de Sitter static patch with Lambda equal to 12 pi over A. Q keeps its own clock, and where P and Q can compare records they agree. Two effective descriptions of what P records: a quantum field on P’s patch, with the Born rule giving the odds of its records, and a four-dimensional de Sitter spacetime recovered holographically, proved given a ruler and a clock. Because everything the ball holds must fit on the area of its horizon, where entropy goes in at fixed volume the boundary pays in area and volumes contract: gravity, with Einstein’s equation in ten frames.';

// The views that run on the static page frame carry no switch state: the script sets it.
export const modes=screen=>`<nav class="world-switch" aria-label="Player mode"><a href="./?mode=world"${screen?'':' aria-current="page"'}>Holographic world</a><a href="./?mode=screen"${screen?' aria-current="page"':''}>Native screen</a></nav>`;

// The chain in one picture: screen, patch field, the inside-out ball with the screen as horizon, gravity.
const figure=`<figure class="story-figure"><img src="../assets/oph-schematic-1200.webp" srcset="../assets/oph-schematic-1200.webp 1200w, ../assets/oph-schematic-2400.webp 2400w" sizes="(max-width: 1440px) 100vw, 1400px" width="1200" height="690" loading="lazy" decoding="async" alt="${figureAlt}">
<figcaption>Left, the screen: each observer’s patch is its history, its own quantum field in two space dimensions and one time, and where patches overlap the observers agree on shared records. Right, the ball that observer P builds from the inside out, one shell per tick of its own clock: range is a round trip on that clock, bearing the direction of arrival, and the horizon is the screen, the static patch of de Sitter space with Λ = 12π/A, proved given a ruler and a clock. All the ball holds must fit on that surface, so volumes contract, and that is gravity. ${link(THEORY+'/blob/main/assets/oph-schematic.png','Full size ↗')}</figcaption></figure>`;

export const about=`<details class="story-about" id="about"><summary>What am I looking at?</summary>
<ol>${parts.map(([title,text,links])=>`<li><h2>${title}</h2><p>${text}</p><p class="story-links">${links.map(([href,label])=>link(href,label)).join('')}</p></li>`).join('')}</ol>${figure}</details>`;

export const storyHead=`<header class="story-head"><div class="story-top"><div class="v5-title"><p class="v5-kicker">A universe that its own observers read into existence</p><h1>Holographic world</h1></div>${modes(false)}</div>
<p class="story-lede">${lede}</p>
${about}</header>`;

// One sentence for each view of Holographic world.
export const viewNotes={
  replays:'Named experiments. Two detectors forecast what a third one reads, and the forecast meets a fresh simulated reading.',
  sky:'Each dot is a report that reached the chosen observer, placed by the counts at which seven observers first received it. Play runs that observer’s own clock: each tick adds the shell of reports that first reached it at that count, and the ball grows out of its frame.',
  order:'Seven observers, each counting its own records. The strips show which records can have come before or after the selected one, in the one order of events that all observers share.',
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
