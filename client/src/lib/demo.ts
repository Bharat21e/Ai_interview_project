/** Free demo content + local scoring. Runs entirely in the browser: no account, no server, no AI quota used. */
export const DEMO_SECONDS = 180;

export const DEMO_QUESTIONS = [
  { q: 'Tell me about yourself and your experience with web development.', topic: 'Introduction', concepts: ['experience', 'projects', 'skills', 'goals'] },
  { q: 'What is the virtual DOM and how does React use it?', topic: 'React', concepts: ['reconciliation', 'diffing', 'render', 'performance'] },
  { q: 'Explain the difference between let, const and var in JavaScript.', topic: 'JavaScript', concepts: ['scope', 'hoisting', 'reassign', 'block'] },
];

export function scoreAnswer(text: string, concepts: string[]) {
  const t = text.toLowerCase();
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const hit = concepts.filter((c) => t.includes(c));
  const missing = concepts.filter((c) => !t.includes(c));
  const coverage = hit.length / concepts.length;
  const length = Math.min(words / 50, 1);
  const score = words === 0 ? 0 : Math.round((0.6 * coverage + 0.4 * length) * 100);
  const tip = missing.length ? `Try to mention ${missing.slice(0, 2).join(' and ')}.` : 'Great coverage of the key ideas.';
  return { score, hit, missing, tip };
}
