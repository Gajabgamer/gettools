export const templates = [
  [
    'study',
    'Study planner',
    'Topics',
    'Read one chapter',
    'Practice',
    'Try three questions',
    'Review',
    'Explain it from memory'
  ],
  [
    'roadmap',
    'Project roadmap',
    'Now',
    'Define the problem',
    'Next',
    'Test a prototype',
    'Later',
    'Launch and measure'
  ],
  [
    'research',
    'Research board',
    'Question',
    'What do we need to learn?',
    'Evidence',
    'Collect sources here',
    'Findings',
    'What changed your mind?'
  ],
  [
    'mood',
    'Mood board',
    'Palette',
    'Drop colour references here',
    'Imagery',
    'Collect photographs',
    'Type',
    'Try a headline'
  ],
  [
    'weekly',
    'Weekly planner',
    'Monday',
    'Pick one priority',
    'Tuesday',
    'Plan deep work',
    'Wednesday',
    'Check progress',
    'Thursday',
    'Finish open tasks',
    'Friday',
    'Reflect on the week',
    'Weekend',
    'Leave room for rest'
  ],
  [
    'ideas',
    'Brainstorming canvas',
    'What if…',
    'Start with one question',
    'Alternatives',
    'Sketch three possibilities',
    'Experiment',
    'Pick one idea to test'
  ]
];
export function spots(slug: string, i: number) {
  const x = (i % 3) * 320,
    y = Math.floor(i / 3) * 250;
  if (slug === 'ideas') return [x, [120, 0, 120][i]];
  if (slug === 'roadmap') return [x, i * 88];
  if (slug === 'research') return i === 0 ? [160, 0] : [(i - 1) * 320, 300];
  if (slug === 'mood') return [x, i === 1 ? 86 : 0];
  return [x, y];
}
