'use client';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Dashboard } from '@/types';

export default function ProgressChart({ data }: { data: Dashboard['progress'] }) {
  const rows = data.map((p) => ({ name: `#${p.attempt}`, score: p.score, role: p.role }));
  return (
    <div className="h-64 w-full" role="img" aria-label="Line chart of interview scores across attempts">
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v: number) => [`${v}/100`, 'Score']} />
          <Line type="monotone" dataKey="score" stroke="#0e7c86" strokeWidth={2.5} dot={{ r: 4 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
