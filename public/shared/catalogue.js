// Programmes the platform supports. Add a programme here, then add its lab, case and quest.
export const CATEGORIES = [
  { id: 'physical', name: 'Physical sciences', programmes: ['physics', 'chemistry', 'industrial-chemistry', 'astronomy', 'materials-science'] },
  { id: 'mathematical', name: 'Mathematical sciences', programmes: ['mathematics', 'applied-mathematics', 'statistics', 'actuarial-science', 'operations-research'] },
];
export const PROGRAMMES = {
  physics: 'Physics', chemistry: 'Chemistry', 'industrial-chemistry': 'Industrial Chemistry', astronomy: 'Astronomy', 'materials-science': 'Materials Science',
  mathematics: 'Mathematics', 'applied-mathematics': 'Applied Mathematics', statistics: 'Statistics', 'actuarial-science': 'Actuarial Science', 'operations-research': 'Operations Research',
};
export const KINDS = {
  lab: { name: 'Lab simulation', what: 'Students change the conditions, record readings and draw a conclusion.' },
  case: { name: 'Branching case', what: 'Students make decisions, and each decision changes what happens next.' },
  quest: { name: 'Quest', what: 'Students clear three chapters of challenges, with new numbers on every retry.' },
};
export const BLOOM = ['Remember', 'Understand', 'Apply', 'Analyse', 'Evaluate', 'Create'];
export const LEVELS = ['Foundation', 'Year 1', 'Year 2', 'Year 3', 'Year 4 or 5', 'Postgraduate'];
