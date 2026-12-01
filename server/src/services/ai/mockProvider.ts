import type { AIProvider, AIRequest } from './aiProvider';

type Q = { questionText: string; topic: string; questionType: 'technical' | 'hr' | 'behavioural'; expectedConcepts: string[] };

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

const clamp = (n: number) => Math.max(0, Math.min(10, Math.round(n)));

/** Deterministic offline provider so the whole app works without an API key. */
export class MockProvider implements AIProvider {
  name = 'mock';

  async generateJson({ task, context }: AIRequest): Promise<unknown> {
    switch (task) {
      case 'questions': {
        const { interviewType, count, difficulty } = context;
        const pool: Q[] =
          interviewType === 'technical' ? TECH
          : interviewType === 'hr' ? HR
          : interviewType === 'behavioural' ? BEH
          : [TECH[0], HR[0], TECH[1], BEH[0], TECH[2], HR[1], TECH[3], BEH[1], TECH[4], HR[2], TECH[5], BEH[2], HR[3]];
        const questions = Array.from({ length: count }, (_, i) => ({ ...pool[i % pool.length], difficulty }));
        return { questions };
      }
      case 'evaluation': {
        const { expectedConcepts, answerText } = context as { expectedConcepts: string[]; answerText: string };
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
