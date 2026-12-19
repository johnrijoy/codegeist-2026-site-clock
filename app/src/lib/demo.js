/**
 * Site Clock: the sample project used by the "Add sample RFIs" button.
 *
 * A fictional six-storey mixed-use building, "Tower 3, Adelaide CBD", under its main works contract (AS 4000). References follow real conventions (MasterFormat spec
 * sections, discipline-prefixed drawing numbers) so a construction reader recognises them; every project detail is
 * invented. Dates are relative to the day the sample is added (in business days), so the demo always shows:
 * - five answered RFIs,
 * - RFI-019: overdue, and the Level 3 slab pour that needed it two business days ago is held up, so a delay event
 *   opens with the contract's notice deadline,
 * - RFI-021: open, holding up the terrace balustrade, with slack,
 * - RFI-022: raised today, asking what RFI-004 already answered.
 */

/** Matching threshold: an earlier RFI counts as "possibly answered before" at or above this score. */
export const MATCH_THRESHOLD = 0.3;

/**
 * Delay damages per day for the sample contract (a typical figure for a mid-size building; the real rate comes from
 * each contract and is set on the Contract settings tab).
 */
export const SAMPLE_DAMAGES_PER_DAY = 12000;

/** Labels the sample uses, so it can be found again (and never added twice). */
export const SAMPLE_LABEL = 'site-clock-sample';

/** The sample's contract name (set on a project that has no saved settings yet). */
export const SAMPLE_CONTRACT = 'Tower 3 main works, Adelaide CBD';

/** Scheduled work the RFIs hold up. `neededBy` is business days from today. */
export const SAMPLE_ACTIVITIES = [
  { id: 'pour', summary: 'Level 3 slab pour, zone B', neededBy: -2 },
  { id: 'balustrade', summary: 'Level 5 terrace balustrade installation', neededBy: 8 },
  { id: 'doors', summary: 'Level 3 door hardware order', neededBy: 12 },
];

/**
 * Sample RFIs. `raised` is business days from today (negative = in the past). `answer` is written into the
 * description after an "Answer:" line. `blocks` names the activity it holds up.
 */
export const SAMPLE_RFIS = [
  {
    summary: 'RFI-004 Door D3.12 clear width: A-301 vs spec 08 71 00',
    question: 'Drawing A-301 shows door D3.12 at 900mm clear width but Section 08 71 00 door hardware schedule lists a 1000mm leaf. Which governs?',
    answer: 'Architect: provide the 1000mm leaf per 08 71 00; A-301 to be revised in the next issue (Rev C).',
    raised: -40,
  },
  {
    summary: 'RFI-009 Level 3 corridor walls: fire rating 60 or 90 minutes?',
    question: 'Fire rating of corridor walls on Level 3: A-502 wall type W4 shows 60 min, spec 09 21 16 calls for 90 min gypsum board assemblies. Please confirm required FRL.',
    answer: 'Fire engineer: FRL 90/90/90 applies to all Level 3 corridor walls. Use the 09 21 16 system.',
    raised: -35,
  },
  {
    summary: 'RFI-011 Slab edge setout at grid C/4: S-201 vs A-101',
    question: 'Slab edge setout at grid C/4 on S-201 conflicts with architectural A-101 by 150mm. Confirm which dimension to use for formwork.',
    answer: 'Structural engineer: S-201 governs. Architectural A-101 will be updated.',
    raised: -30,
  },
  {
    summary: 'RFI-014 Supply duct clashes with beam B12 at grid D/5',
    question: 'Ductwork M-101 clashes with beam B12 at grid D/5. Request revised duct route or beam penetration detail.',
    answer: 'Mechanical engineer: reroute the duct below B12; revised M-101 Rev B attached.',
    raised: -25,
  },
  {
    summary: 'RFI-017 Podium waterproofing: which membrane system?',
    question: 'Waterproofing membrane to podium: spec 07 13 26 vs 07 14 16 both referenced on A-601. Which system is required?',
    answer: 'Architect: 07 14 16 fluid-applied membrane. Delete the 07 13 26 reference on A-601.',
    raised: -20,
  },
  {
    summary: 'RFI-019 Level 3 slab: hydraulic riser sleeves at grid B/3 missing from S-203',
    question: 'Hydraulic riser penetrations at grid B/3 are shown on H-301 but not on the Level 3 slab plan S-203. Confirm sleeve sizes and positions before the Level 3 pour.',
    answer: null,
    raised: -9,
    blocks: 'pour',
  },
  {
    summary: 'RFI-021 Level 5 terrace balustrade height above planters',
    question: 'Balustrade on the Level 5 terrace is drawn at 1000mm on A-405, but the landscape plan L-101 shows planters against it. Confirm height above the planter top.',
    answer: null,
    raised: -3,
    blocks: 'balustrade',
  },
  {
    summary: 'RFI-022 Door D3.12 width: plan or hardware schedule?',
    question: 'Door width at D3.12 on drawing A301: the hardware spec section 087100 says a 1000mm leaf, the plan says 900 clear. Please clarify which to order.',
    answer: null,
    raised: 0,
    blocks: 'doors',
  },
];

/** A minimal Atlassian Document Format document with one paragraph per line of text. */
/** A short extract of the project specification, saved to Confluence with the sample so the spec check has something to find. */
export const SAMPLE_SPEC_TITLE = 'Tower 3 specification extract (sample)';
export const SAMPLE_SPEC = [
  ['03 30 00 Cast-in-place concrete', [
    '3.2 Pour approval. Give the superintendent 24 hours notice before each pour, with the pre-pour checklist signed by the formwork and reinforcement subcontractors.',
  ]],
  ['05 52 00 Metal railings and balustrades', [
    '2.1 Material. Stainless steel posts and handrails, grade 316, with toughened laminated glass infill panels.',
    '2.3 Height. Terrace balustrade height: 1000 mm minimum above finished floor, or above the top of any planter, fixed seat or other climbable element within 500 mm of the balustrade (NCC Volume One D3D17). Where planters stand against the terrace balustrade, raise the balustrade to keep 1000 mm above the planter top.',
  ]],
  ['07 14 16 Fluid-applied waterproofing', [
    '2.1 System. Podium and terrace waterproofing: fluid-applied polyurethane membrane, two coats, with a 10-year warranty.',
  ]],
  ['08 71 00 Door hardware', [
    '1.4 Leaf sizes. The door hardware schedule governs door leaf sizes; the architectural plans show clear openings only.',
  ]],
  ['09 21 16 Gypsum board assemblies', [
    '2.2 Fire-rated walls. Corridor walls: FRL 90/90/90 gypsum board systems, tested to AS 1530.4.',
  ]],
];

/** The sample spec as Confluence storage format. */
export function sampleSpecStorage() {
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return [
    '<p><em>Fictional extract for the Site Clock sample project. Site Clock checks open RFIs against pages like this one.</em></p>',
    ...SAMPLE_SPEC.map(([h, ps]) => `<h2>${esc(h)}</h2>${ps.map((p) => `<p>${esc(p)}</p>`).join('')}`),
  ].join('');
}

export function adf(lines) {
  return {
    type: 'doc',
    version: 1,
    content: lines.filter(Boolean).map((line) => ({ type: 'paragraph', content: [{ type: 'text', text: line }] })),
  };
}
