export function fullPlan(count: number) {
  const w: [string, number][] = [['theory', 0.4], ['HR', 0.2], ['behavioural', 0.2], ['coding', 0.2]];
  const raw = w.map(([name, p]) => ({ name, exact: Math.round(p * count * 1e6) / 1e6 }));
  const out: Record<string, number> = {};
  let used = 0;
  raw.forEach((r) => { out[r.name] = Math.floor(r.exact); used += Math.floor(r.exact); });
  raw.sort((a, b) => (b.exact % 1) - (a.exact % 1));
  for (let i = 0; used < count; i++, used++) out[raw[i % raw.length].name]++;
  return `${out.theory} theory, ${out.HR} HR, ${out.behavioural} behavioural, ${out.coding} coding`;
}