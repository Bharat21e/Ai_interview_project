import { buildPlan, interleave } from '../../utils/plan';
import type { AIProvider, AIRequest } from './aiProvider';

type Q = { questionText: string; topic: string; questionType: 'technical' | 'hr' | 'behavioural' | 'coding'; expectedConcepts: string[] };

const TECH: Q[] = [
  { questionText: 'Explain the difference between let, const and var in JavaScript.', topic: 'JavaScript', questionType: 'technical', expectedConcepts: ['scope', 'hoisting', 'reassignment', 'temporal dead zone'] },
  { questionText: 'What is the virtual DOM and how does React use it?', topic: 'React', questionType: 'technical', expectedConcepts: ['reconciliation', 'diffing', 're-render', 'performance'] },
  { questionText: 'How does the Node.js event loop work?', topic: 'Node.js', questionType: 'technical', expectedConcepts: ['single thread', 'call stack', 'callback queue', 'non-blocking'] },
  { questionText: 'When would you embed documents versus reference them in MongoDB?', topic: 'MongoDB', questionType: 'technical', expectedConcepts: ['data modelling', 'embedding', 'referencing', 'query patterns'] },
  { questionText: 'Explain REST principles and common HTTP status codes.', topic: 'REST APIs', questionType: 'technical', expectedConcepts: ['stateless', 'resources', 'verbs', 'status codes'] },
  { questionText: 'How do Promises and async/await differ, and how do you handle errors in each?', topic: 'Async JavaScript', questionType: 'technical', expectedConcepts: ['promise states', 'try catch', 'microtask', 'parallel'] },
];
const HR: Q[] = [
  { questionText: 'Tell me about yourself and your career so far.', topic: 'Introduction', questionType: 'hr', expectedConcepts: ['background', 'skills', 'achievements', 'goals'] },
  { questionText: 'Why do you want this role and our company?', topic: 'Motivation', questionType: 'hr', expectedConcepts: ['research', 'fit', 'growth', 'value'] },
  { questionText: 'What are your biggest strengths and one weakness you are improving?', topic: 'Self-awareness', questionType: 'hr', expectedConcepts: ['strength', 'example', 'weakness', 'improvement'] },
  { questionText: 'Where do you see yourself in five years?', topic: 'Career goals', questionType: 'hr', expectedConcepts: ['goals', 'learning', 'ambition', 'alignment'] },
];
const BEH: Q[] = [
  { questionText: 'Describe a time you resolved a conflict within a team.', topic: 'Teamwork', questionType: 'behavioural', expectedConcepts: ['situation', 'task', 'action', 'result'] },
  { questionText: 'Tell me about a project that failed or missed a deadline. What did you learn?', topic: 'Resilience', questionType: 'behavioural', expectedConcepts: ['situation', 'ownership', 'action', 'lesson'] },
  { questionText: 'Give an example of when you had to learn a new technology quickly.', topic: 'Adaptability', questionType: 'behavioural', expectedConcepts: ['situation', 'approach', 'result', 'reflection'] },
];

const q = (questionText: string, topic: string, questionType: Q['questionType'], expectedConcepts: string[]): Q => ({ questionText, topic, questionType, expectedConcepts });
TECH.push(
  q('What is a closure in JavaScript and where would you use one?', 'JavaScript', 'technical', ['lexical scope', 'function', 'private', 'callback']),
  q('How do cookies and JWT tokens differ for authentication?', 'Authentication', 'technical', ['stateless', 'cookie', 'token', 'security']),
  q('What is the difference between SQL and NoSQL databases?', 'Databases', 'technical', ['schema', 'relations', 'scalability', 'use case']),
  q('How do props and state differ in React?', 'React', 'technical', ['immutable', 'parent', 'rerender', 'component']),
);
HR.push(q('How do you handle pressure and tight deadlines?', 'Work style', 'hr', ['prioritise', 'communication', 'example', 'calm']));
BEH.push(
  q('Describe a time you received critical feedback and what you did with it.', 'Growth', 'behavioural', ['situation', 'feedback', 'action', 'improvement']),
  q('Tell me about a time you took the initiative without being asked.', 'Initiative', 'behavioural', ['situation', 'initiative', 'action', 'result']),
);
const CODE: Q[] = [
  q('Write a function that reverses a string without using the built-in reverse method.', 'Coding: strings', 'coding', ['function', 'return', 'loop', 'string']),
  q('Write a function that returns true if a string is a palindrome.', 'Coding: strings', 'coding', ['function', 'return', 'lowercase', 'compare']),
  q('Write a function that finds the largest number in an array.', 'Coding: arrays', 'coding', ['function', 'return', 'array', 'max']),
  q('Write a function that removes duplicate values from an array.', 'Coding: arrays', 'coding', ['function', 'return', 'set', 'array']),
  q('Write a function that counts how many times each word appears in a sentence.', 'Coding: objects', 'coding', ['function', 'split', 'object', 'count']),
];
const POOLS: Record<string, Q[]> = { technical: TECH, hr: HR, behavioural: BEH, coding: CODE };

const clamp = (n: number) => Math.max(0, Math.min(10, Math.round(n)));

/** Deterministic offline provider so the whole app works without an API key. */
export class MockProvider implements AIProvider {
  name = 'mock';

  async generateJson({ task, context }: AIRequest): Promise<unknown> {
    switch (task) {
      case 'questions': {
        const { interviewType, count, difficulty } = context;
        const used: Record<string, number> = {};
        const questions = interleave(buildPlan(interviewType, count)).map((cat) => {
          const pool = POOLS[cat];
          const n = (used[cat] = (used[cat] ?? -1) + 1);
          return { ...pool[n % pool.length], difficulty };
        });
        return { questions };
      }
      case 'evaluation':
        return mockEvaluate(context.expectedConcepts, context.answerText);
      case 'batchEvaluation':
        return { evaluations: (context.items as any[]).map((i) => ({ id: i.id, ...mockEvaluate(i.expectedConcepts, i.answerText) })) };
      case 'followUp': {
        const { topic } = context;
        return {
          questionText: `Can you give a concrete example from your own experience related to ${topic ?? 'that'}, and what trade-offs did you face?`,
          expectedConcepts: ['example', 'trade-offs', 'decision'],
        };
      }
      case 'summary': {
        const { overallScore, role } = context;
        const band = overallScore >= 75 ? 'a strong performance' : overallScore >= 50 ? 'a solid base with clear room to grow' : 'an early-stage attempt with plenty to improve';
        return { summary: `This ${role} interview showed ${band} (${overallScore}/100). Review the recommended topics and retry to track your progress.` };
      }
    }
  }
}

function mockEvaluate(expectedConcepts: string[], answerText: string) {
  const text = answerText.toLowerCase();
  const words = answerText.trim().split(/\s+/).filter(Boolean).length;
  const hit = expectedConcepts.filter((c) => text.includes(c.toLowerCase()));
  const missing = expectedConcepts.filter((c) => !text.includes(c.toLowerCase()));
  const coverage = expectedConcepts.length ? hit.length / expectedConcepts.length : 0;
  const length = Math.min(words / 60, 1);
  return {
    scores: {
      technicalAccuracy: clamp(2 + coverage * 7),
      conceptUnderstanding: clamp(2 + coverage * 7.5),
      problemSolving: clamp(2 + length * 5 + coverage * 3),
      communication: clamp(3 + length * 6),
      relevance: clamp(2 + coverage * 8),
    },
    strengths: [
      ...(hit.length ? [`You covered: ${hit.join(', ')}.`] : []),
      ...(words >= 40 ? ['Your answer had enough detail to follow your reasoning.'] : []),
    ].slice(0, 5),
    improvements: [
      ...(words < 40 ? ['Add more detail and a concrete example.'] : []),
      ...(missing.length ? ['Structure your answer: definition, how it works, example, trade-offs.'] : []),
    ],
    missingConcepts: missing,
    improvedAnswer: `A strong answer would clearly explain ${expectedConcepts.join(', ')}, give a short real-world example, and finish with a trade-off or best practice.`,
  };
}