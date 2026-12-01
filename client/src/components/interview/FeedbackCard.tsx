import { ScoreBadge, ScoreBar } from '@/components/ui';
import { label } from '@/lib/format';
import type { Evaluation } from '@/types';

const List = ({ title, items, tone }: { title: string; items: string[]; tone?: string }) =>
  items.length ? (
    <div>
      <h3 className="mb-1 text-sm">{title}</h3>
      <ul className={`list-disc space-y-1 pl-5 text-sm ${tone ?? ''}`}>{items.map((s, i) => <li key={i}>{s}</li>)}</ul>
    </div>
  ) : null;

export default function FeedbackCard({ ev, skipped = false }: { ev: Evaluation; skipped?: boolean }) {
  if (skipped) return <div className="alert-info">You skipped this question. It counts as 0 in your report.</div>;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2>Feedback</h2>
        <div className="text-sm">Overall <ScoreBadge score={ev.overallScore} className="ml-1" /></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {Object.entries(ev.scores).map(([k, v]) => <ScoreBar key={k} label={label(k.replace(/([A-Z])/g, ' $1').toLowerCase())} value={v} max={10} />)}
      </div>
      <List title="What worked" items={ev.strengths} />
      <List title="What to improve" items={ev.improvements} />
      <List title="Concepts you missed" items={ev.missingConcepts} tone="text-amber-800" />
      {ev.improvedAnswer && (
        <div className="rounded-lg bg-brand-50 p-4">
          <h3 className="mb-1 text-sm">A stronger answer</h3>
          <p className="text-sm leading-relaxed text-slate-800">{ev.improvedAnswer}</p>
        </div>
      )}
    </div>
  );
}
