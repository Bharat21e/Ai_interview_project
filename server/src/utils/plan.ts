export type Category = 'technical' | 'hr' | 'behavioural' | 'coding';
export type Plan = Partial<Record<Category, number>>;

const WEIGHTS: Record<string, Plan> = {
  full: { technical: 0.4, hr: 0.2, behavioural: 0.2, coding: 0.2 }, // 20 questions -> 8 / 4 / 4 / 4
  mixed: { technical: 0.5, hr: 0.25, behavioural: 0.25 },
};

/** How many questions of each category an interview should contain (always adds up to `count`). */
export function buildPlan(type: string, count: number): Plan {
  if (type === 'technical' || type === 'hr' || type === 'behavioural') return { [type]: count } as Plan;
  const w = WEIGHTS[type] ?? WEIGHTS.mixed;
  const cats = Object.keys(w) as Category[];
  const raw = cats.map((c) => ({ c, exact: Math.round((w[c] as number) * count * 1e6) / 1e6 }));
  const plan: Plan = {};
  let used = 0;
  raw.forEach(({ c, exact }) => { plan[c] = Math.floor(exact); used += Math.floor(exact); });
  raw.sort((a, b) => (b.exact % 1) - (a.exact % 1));
  for (let i = 0; used < count; i++, used++) plan[raw[i % raw.length].c] = (plan[raw[i % raw.length].c] ?? 0) + 1;
  return plan;
}

export function planText(plan: Plan): string {
  const names: Record<Category, string> = { technical: 'technical theory', hr: 'HR', behavioural: 'behavioural', coding: 'coding (the candidate answers by writing code)' };
  return (Object.keys(plan) as Category[]).filter((c) => plan[c]).map((c) => `${plan[c]} ${names[c]}`).join(', ');
}

/** Spread categories out so the interview alternates (starts with HR/intro when present). */
export function interleave(plan: Plan): Category[] {
  const left = { ...plan } as Record<Category, number>;
  const order: Category[] = ['hr', 'technical', 'behavioural', 'coding'];
  const out: Category[] = [];
  while (order.some((c) => (left[c] ?? 0) > 0)) {
    for (const c of order) if ((left[c] ?? 0) > 0) { out.push(c); left[c]--; }
  }
  return out;
}