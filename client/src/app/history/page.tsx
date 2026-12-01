'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import { EmptyState, ErrorBox, ScoreBadge, Spinner } from '@/components/ui';
import { formatDate, label } from '@/lib/format';
import { interviewApi } from '@/services/api';
import type { Interview } from '@/types';

function Content() {
  const [items, setItems] = useState<Interview[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { interviewApi.list().then((r) => setItems(r.interviews)).catch((e) => setError(e.message)); }, []);

  if (error) return <div className="page"><ErrorBox message={error} /></div>;
  if (!items) return <Spinner />;
  return (
    <div className="page space-y-4">
      <h1>Interview history</h1>
      {items.length === 0 ? (
        <EmptyState title="Nothing here yet" hint="Your finished and in-progress interviews will be listed here."><Link href="/interview/new" className="btn-primary">Start an interview</Link></EmptyState>
      ) : (
        <div className="panel overflow-x-auto !p-0">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr>{['Role', 'Type', 'Level', 'Date', 'Status', 'Score', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((i) => (
                <tr key={i._id}>
                  <td className="px-4 py-3 font-medium text-ink">{i.role}</td><td className="px-4 py-3">{label(i.interviewType)}</td><td className="px-4 py-3">{label(i.difficulty)}</td>
                  <td className="px-4 py-3">{formatDate(i.createdAt)}</td><td className="px-4 py-3">{label(i.status)}</td>
                  <td className="px-4 py-3">{i.overallScore != null ? <ScoreBadge score={i.overallScore} /> : '-'}</td>
                  <td className="px-4 py-3 text-right"><Link className="font-medium text-brand-600 underline" href={i.status === 'completed' ? `/interview/${i._id}/report` : `/interview/${i._id}`}>{i.status === 'completed' ? 'Report' : i.status === 'draft' ? 'Start' : 'Resume'}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export default function HistoryPage() { return <ProtectedRoute><Content /></ProtectedRoute>; }
