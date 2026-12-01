import { scoreTone } from '@/lib/format';

export function Spinner({ text = 'Loading…' }: { text?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
      {text}
    </div>
  );
}

export const ErrorBox = ({ message }: { message: string }) => (message ? <div role="alert" className="alert-error">{message}</div> : null);

export function ScoreBadge({ score, className = '' }: { score: number; className?: string }) {
  return <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-semibold ${scoreTone(score)} ${className}`}>{score}</span>;
}

export function ScoreBar({ label, value, max = 100 }: { label: string; value: number; max?: number }) {
  const pct = Math.round((value / max) * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm"><span>{label}</span><span className="font-medium text-ink">{value}{max === 10 ? '/10' : ''}</span></div>
      <div className="h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-brand-500" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export const EmptyState = ({ title, hint, children }: { title: string; hint: string; children?: React.ReactNode }) => (
  <div className="panel py-10 text-center">
    <p className="font-semibold text-ink">{title}</p>
    <p className="mt-1 text-sm text-slate-500">{hint}</p>
    {children && <div className="mt-4">{children}</div>}
  </div>
);
