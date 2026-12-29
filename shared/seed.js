// Starter content so a new community never opens to an empty room.
// Every person and piece of work here is fictional sample data.

export const SEED_USERS = [
  { handle: 'amara', name: 'Amara Okafor', field: 'Economics', institution: 'PhD candidate, development economics', bio: 'Mobile money, informal credit and why village savings groups outlive NGO programmes.', verified: 1, reputation: 412 },
  { handle: 'jonah', name: 'Jonah Weiss', field: 'Philosophy', institution: 'Postdoc, philosophy of mind', bio: 'Predictive processing, and whether "explanation" means anything in deep learning.', verified: 1, reputation: 388 },
  { handle: 'mei', name: 'Mei Lin Zhou', field: 'Computer Science', institution: 'PhD student, machine learning', bio: 'Interpretability of small transformers. I break models to see what is inside.', verified: 1, reputation: 530 },
  { handle: 'rafael', name: 'Rafael Duarte', field: 'Climate & Earth', institution: 'Research fellow, hydrology', bio: 'Monsoon variability, glacier melt and the Indus basin.', verified: 1, reputation: 297 },
  { handle: 'sana', name: 'Sana Qureshi', field: 'Biology & Medicine', institution: 'MD-PhD student, immunology', bio: 'Autoimmunity after viral infection. Reading group host on Thursdays.', verified: 1, reputation: 341 },
  { handle: 'theo', name: 'Theo Marchetti', field: 'Physics', institution: 'PhD candidate, condensed matter', bio: 'Twisted bilayer materials. Happy to explain anything with a hand-drawn band diagram.', verified: 0, reputation: 205 },
  { handle: 'noor', name: 'Noor Haddad', field: 'Political Science', institution: 'Masters student, comparative politics', bio: 'Coalitions, protest and how institutions remember.', verified: 0, reputation: 164 },
  { handle: 'elias', name: 'Elias Brandt', field: 'Mathematics', institution: 'Independent researcher', bio: 'Combinatorics and the occasional Lean proof.', verified: 0, reputation: 120 }
];

export const SEED_ROOMS = [
  { slug: 'causal-inference', name: 'Causal Inference Commons', field: 'Economics', kind: 'open', owner: 'amara', description: 'Identification strategies, instruments that are too good to be true, and DAGs drawn badly on purpose.' },
  { slug: 'mind-and-machines', name: 'Mind & Machines', field: 'Philosophy', kind: 'seminar', owner: 'jonah', description: 'Weekly seminar where philosophers and ML researchers argue about what models understand.', schedule: 'Thursdays, 7 PM PKT' },
  { slug: 'interpretability', name: 'Interpretability Lab Notes', field: 'Computer Science', kind: 'open', owner: 'mei', description: 'Share circuits, probes and failed experiments. Negative results are welcome here.' },
  { slug: 'indus-water', name: 'Water, Ice & the Indus', field: 'Climate & Earth', kind: 'reading', owner: 'rafael', description: 'A reading group on South Asian hydrology, glacier data and climate adaptation.', schedule: 'Alternate Sundays' },
  { slug: 'thesis-clinic', name: 'Thesis Clinic', field: 'Design & HCI', kind: 'open', owner: 'noor', description: 'Stuck on a research question, a chapter structure or a methods section? Bring it here. All fields.' },
  { slug: 'immunology-journal-club', name: 'Immunology Journal Club', field: 'Biology & Medicine', kind: 'reading', owner: 'sana', description: 'One paper a week, read closely. Methods first, headlines last.', schedule: 'Thursdays' },
  { slug: 'proofs-in-progress', name: 'Proofs in Progress', field: 'Mathematics', kind: 'open', owner: 'elias', description: 'Half-finished proofs, formalisation in Lean, and the joy of a good counterexample.' }
];

// minutesAgo keeps sample activity looking recent whenever the database is seeded.
export const SEED_MESSAGES = [
  ['causal-inference', 'amara', 'note', 'Opening thought for the week: most "natural experiments" in development papers are natural only to the author. What is the most convincing one you have read?', 300],
  ['causal-inference', 'noor', 'question', 'Does rainfall still count as a credible instrument for income if rainfall also changes conflict risk directly?', 280],
  ['causal-inference', 'amara', 'objection', 'It fails the exclusion restriction in most settings I know. Rainfall moves prices, migration and conflict at once, so it is a bundle, not an instrument.', 270],
  ['causal-inference', 'elias', 'evidence', 'Sarsons (2015) makes this point with Indian dam data: rain shocks matter less downstream of dams, but riots still respond. That points to a channel other than income.', 255],
  ['mind-and-machines', 'jonah', 'note', 'Tonight: "Does a world model require a self model?" Pre-read is pinned in the workshop. Bring one objection each.', 190],
  ['mind-and-machines', 'mei', 'objection', 'I think "world model" is doing too much work. A probe finding board state in a game model is a decodable variable, not a model in the sense philosophers mean.', 170],
  ['mind-and-machines', 'jonah', 'question', 'Then what would count as evidence for a model in the strong sense? Counterfactual use, not just decodability?', 160],
  ['interpretability', 'mei', 'evidence', 'Negative result: the "induction head" signature appears in my 2-layer model at step 1.2k, but ablating it barely hurts copying. Something else is carrying the load.', 120],
  ['interpretability', 'theo', 'suggestion', 'Try path patching instead of zero-ablation. Zeroing can push activations off distribution and make heads look less important than they are.', 110],
  ['indus-water', 'rafael', 'note', 'This fortnight: the glacier mass balance datasets for the upper Indus and why they disagree by up to 40%.', 90],
  ['thesis-clinic', 'noor', 'question', 'My committee says my research question is "too broad". It is: how do protest movements change party systems? How do you narrow without losing the point?', 60],
  ['thesis-clinic', 'sana', 'suggestion', 'Pick one mechanism and one decade. "How did the 2007 lawyers\u2019 movement change candidate selection in two parties?" is a thesis. Yours is a career.', 52],
  ['immunology-journal-club', 'sana', 'note', 'This week: long-term B cell memory after mild infection. Start with Figure 2 and the gating strategy before you read the abstract.', 40],
  ['proofs-in-progress', 'elias', 'question', 'Has anyone formalised a Ramsey-type bound in Lean 4 without mathlib\u2019s heavy machinery? I keep drowning in coercions.', 25]
];

export const SEED_PAPERS = [
  {
    key: 'savings-groups', author: 'amara', field: 'Economics', stage: 'Thesis chapter',
    title: 'Why savings groups survive: informal credit after the NGO leaves',
    abstract: 'Village savings and loan associations are often introduced by NGOs with a two-year horizon. Using a panel of 412 groups across three districts, I find that 71% remain active five years after support ends. Survival is predicted less by financial returns than by the share of members who hold roles in other community institutions. I argue savings groups persist because they become part of a wider web of mutual obligation, and I discuss what this means for programme design.',
    asks: 'Is the institutional-overlap measure convincing, or is it a proxy for village size? I would value methods objections most.',
    link: '', minutesAgo: 2600,
    responses: [
      ['noor', 'question', 'How do you separate "members hold other roles" from "the village simply has more institutions"? Is there a per-capita version of the measure?', 2400, 6],
      ['elias', 'suggestion', 'A permutation test that reshuffles role-holding within villages would show whether the effect survives once village-level structure is held fixed.', 2300, 4],
      ['jonah', 'praise', 'The framing in the introduction, persistence as obligation rather than return, is the clearest statement of the idea I have read.', 2100, 3]
    ]
  },
  {
    key: 'world-models', author: 'jonah', field: 'Philosophy', stage: 'Working draft',
    title: 'Decodable is not representational: what probing studies can and cannot show',
    abstract: 'Probing classifiers are now the main evidence that language models "represent" the world. I distinguish three claims that are often run together: that information is decodable, that it is used by the model, and that it plays the functional role of a representation. Drawing on intervention studies and the philosophy of content, I argue only the third supports talk of world models, and propose a counterfactual-use test.',
    asks: 'ML readers: is my description of causal intervention methods accurate? I would rather be corrected now than by a reviewer.',
    link: '', minutesAgo: 900,
    responses: [
      ['mei', 'objection', 'Section 3 treats activation patching and causal scrubbing as one method. They make different assumptions about what "the same computation" means, and your argument leans on the difference.', 800, 8],
      ['theo', 'question', 'Would a physical analogy help? A thermometer carries information about temperature and is used, but we do not say it represents. What does the third condition add?', 700, 5]
    ]
  },
  {
    key: 'glacier-data', author: 'rafael', field: 'Climate & Earth', stage: 'Proposal',
    title: 'Reconciling glacier mass balance estimates in the upper Indus basin',
    abstract: 'Published mass balance estimates for upper Indus glaciers disagree by up to 40%, which matters for downstream water planning. I propose a reconciliation using matched geodetic and in-situ records, with an error model that treats debris cover explicitly. The proposal outlines data sources, a validation plan with two field sites, and how the results would feed seasonal flow forecasts.',
    asks: 'Looking for two discussants: one remote-sensing person and one water policy person.',
    link: '', minutesAgo: 400,
    responses: [
      ['sana', 'question', 'Naive outsider question: how much of the 40% gap is measurement error and how much is genuinely different glaciers being sampled?', 350, 2]
    ]
  },
  {
    key: 'small-circuits', author: 'mei', field: 'Computer Science', stage: 'Preprint',
    title: 'Copying without induction heads: alternative circuits in two-layer transformers',
    abstract: 'Induction heads are widely treated as the mechanism behind in-context copying. Training 40 two-layer models from different seeds, we find that 11 develop strong copying with weak induction-head signatures. Path patching reveals a distributed circuit combining positional heads with MLP lookups. We release the models and the patching code.',
    asks: 'Do the seeds look like enough to you? And is "alternative circuit" overclaiming for 11 of 40?',
    link: '', minutesAgo: 1500,
    responses: [
      ['jonah', 'evidence', 'Your Figure 4 is the strongest part: the circuit transfers to the held-out copying task. I would lead with it.', 1400, 7],
      ['elias', 'objection', '11 of 40 with no confidence interval reads as anecdote. Report the rate with an interval and say what share of seeds you expect in general.', 1300, 9]
    ]
  },
  {
    key: 'party-systems', author: 'noor', field: 'Political Science', stage: 'Idea',
    title: 'When protest becomes procedure: movements and candidate selection',
    abstract: 'Early idea for a masters thesis. Large protest movements sometimes leave no trace on party systems and sometimes reshape how candidates are chosen. I want to compare two cases and ask whether the difference lies in the movement\u2019s ties to professional associations.',
    asks: 'Is this a thesis yet? What would make the comparison fair?',
    link: '', minutesAgo: 120,
    responses: []
  },
  {
    key: 'b-cell-memory', author: 'sana', field: 'Biology & Medicine', stage: 'Working draft',
    title: 'Durability of B cell memory after mild viral infection',
    abstract: 'We follow 86 adults for 18 months after mild infection and measure antigen-specific memory B cells. Memory B cell frequency remains stable while serum antibody declines, consistent with a shift from active to latent protection. We discuss implications for booster timing and the limits of antibody titres as a correlate of protection.',
    asks: 'Statistics check: I used a mixed model with a random intercept per person. Should slope also be random?',
    link: '', minutesAgo: 3200,
    responses: [
      ['amara', 'suggestion', 'With 86 people and repeated measures, a random slope is usually worth it. Compare both by likelihood ratio and report the one you chose with the reason.', 3000, 5]
    ]
  }
];
