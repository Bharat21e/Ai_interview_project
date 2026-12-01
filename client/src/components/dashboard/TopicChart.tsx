'use client';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function TopicChart({ data }: { data: { topic: string; score: number }[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Bar chart of average score per topic">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} />
          <YAxis type="category" dataKey="topic" width={110} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v: number) => [`${v}/100`, 'Average']} />
          <Bar dataKey="score" fill="#e9a23b" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
