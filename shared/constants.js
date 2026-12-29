// Shared by the API server and the web app, so both sides enforce the same rules.

export const FIELDS = [
  'Computer Science',
  'Economics',
  'Philosophy',
  'Physics',
  'Biology & Medicine',
  'Climate & Earth',
  'Mathematics',
  'Political Science',
  'Psychology & Neuro',
  'History',
  'Law',
  'Design & HCI'
];

// Every contribution is tagged, so a thread reads like a seminar, not a comment section.
export const MESSAGE_KINDS = ['note', 'question', 'objection', 'evidence', 'suggestion'];
export const RESPONSE_KINDS = ['question', 'objection', 'evidence', 'suggestion', 'praise'];

export const ROOM_KINDS = {
  open: 'Open room',
  seminar: 'Seminar',
  reading: 'Reading group'
};

export const PAPER_STAGES = ['Idea', 'Proposal', 'Working draft', 'Thesis chapter', 'Preprint'];

export const LIMITS = {
  handle: { min: 3, max: 24 },
  name: { min: 2, max: 60 },
  password: { min: 10, max: 128 },
  bio: 400,
  message: 2000,
  response: 4000,
  paperTitle: 180,
  abstract: 3000,
  asks: 600,
  roomName: 60,
  roomDescription: 400
};

// Like alphaXiv: anything voted to this score or below is collapsed (still viewable).
export const HIDE_SCORE = -3;
// Distinct reports that auto-hide a post until a moderator reviews it.
export const AUTO_HIDE_REPORTS = 3;
