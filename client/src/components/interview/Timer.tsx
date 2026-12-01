'use client';
import { useEffect, useRef, useState } from 'react';
import { mmss } from '@/lib/format';

export default function Timer({ startedAt, durationMin, onExpire }: { startedAt: string; durationMin: number; onExpire: () => void }) {
  const end = new Date(startedAt).getTime() + durationMin * 60_000;
  const [left, setLeft] = useState(Math.round((end - Date.now()) / 1000));
  const fired = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setLeft(Math.round((end - Date.now()) / 1000)), 1000);
    return () => clearInterval(id);
  }, [end]);

  useEffect(() => {
    if (left <= 0 && !fired.current) { fired.current = true; onExpire(); }
  }, [left, onExpire]);

  return (
    <span className={`rounded-md px-2.5 py-1 text-sm font-semibold tabular-nums ${left < 60 ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'}`} aria-label="Time remaining">
      {mmss(left)}
    </span>
  );
}
