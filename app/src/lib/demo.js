/**
 * Site Clock: default settings and the sample RFI log used by the "Add sample RFIs" button.
 *
 * The sample is written for a fictional six-storey mixed-use building ("Tower 2"). The references follow real
 * conventions (MasterFormat spec sections, discipline-prefixed drawing numbers) so a construction reader recognises them,
 * but every project detail is invented.
 */

/** Defaults until the contract settings page exists (M2). */
export const DEFAULTS = {
  // Business days the designer has to answer an RFI (typical contracts allow 5-10).
  replyDays: 7,
  // South Australian public holidays over the build period (editable in settings later).
  holidays: ['2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26', '2027-03-08', '2027-03-26', '2027-03-29'],
  // An earlier RFI counts as "possibly answered before" at or above this score.
  matchThreshold: 0.3,
};

/** Label that marks a Jira work item as an RFI, and the extra label for RFIs that already have an answer. */
export const RFI_LABEL = 'rfi';
export const ANSWERED_LABEL = 'rfi-answered';

/**
 * Sample RFIs. `answer` is set for RFIs that were already answered; it is written into the description after
 * an "Answer:" line, which is where the panel looks for it.
 */
export const SAMPLE_RFIS = [
  {
    summary: 'RFI-004 Door D3.12 clear width: A-301 vs 08 71 00',
    question:
      'Drawing A-301 shows door D3.12 at 900mm clear width but Section 08 71 00 door hardware schedule lists a 1000mm leaf. Which governs?',
    answer: 'Architect: provide the 1000mm leaf per 08 71 00; A-301 to be revised in the next issue (Rev C).',
  },
  {
    summary: 'RFI-009 Level 3 corridor wall fire rating',
    question:
      'Fire rating of corridor walls on Level 3: A-502 wall type W4 shows 60 min, spec 09 21 16 calls for 90 min gypsum board assemblies. Please confirm required FRL.',
    answer: 'Fire engineer: FRL 90/90/90 applies to all Level 3 corridor walls. Use the 09 21 16 system.',
  },
  {
    summary: 'RFI-011 Slab edge setout at grid C/4',
    question:
      'Slab edge setout at grid C/4 on S-201 conflicts with architectural A-101 by 150mm. Confirm which dimension to use for formwork.',
    answer: 'Structural engineer: S-201 governs. Architectural A-101 will be updated.',
  },
  {
    summary: 'RFI-014 Duct clash with beam B12',
    question: 'Ductwork M-101 clashes with beam B12 at grid D/5. Request revised duct route or beam penetration detail.',
    answer: 'Mechanical engineer: reroute the duct below B12; revised M-101 Rev B attached.',
  },
  {
    summary: 'RFI-017 Podium waterproofing system',
    question:
      'Waterproofing membrane to podium: spec 07 13 26 vs 07 14 16 both referenced on A-601. Which system is required?',
    answer: 'Architect: 07 14 16 fluid-applied membrane. Delete the 07 13 26 reference on A-601.',
  },
  {
    summary: 'RFI-021 Balustrade height to Level 5 terrace',
    question:
      'Balustrade on the Level 5 terrace is drawn at 1000mm on A-405, but the landscape plan L-101 shows planters against it. Confirm height above the planter top.',
    answer: null,
  },
  {
    summary: 'RFI-022 Door width at D3.12',
    question:
      'Door width at D3.12 on drawing A301: the hardware spec section 087100 says a 1000mm leaf, the plan says 900 clear. Please clarify which to order.',
    answer: null,
  },
];

/** A minimal Atlassian Document Format document with one paragraph per line of text. */
export function adf(lines) {
  return {
    type: 'doc',
    version: 1,
    content: lines.filter(Boolean).map((line) => ({ type: 'paragraph', content: [{ type: 'text', text: line }] })),
  };
}
