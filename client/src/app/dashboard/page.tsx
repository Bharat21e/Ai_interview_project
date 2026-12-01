'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import ProgressChart from '@/components/dashboard/ProgressChart';
import TopicChart from '@/components/dashboard/TopicChart';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import { EmptyState, ErrorBox, Spinner } from '@/components/ui';
import { formatDate, label } from '@/lib/format';
import { analyticsApi } from '@/services/api';
import { useAuth } from '@/store/AuthContext';
import type { Dashboard } from '@/types';

function Content() {
  const { user } = useAuth();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { analyticsApi.dashboard().then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <div className="page"><ErrorBox message={error} /></div>;
  if (!data) return <Spinner />;

  return (
    <div className="page space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1>Welcome back, {user?.name.split(' ')[0]}</h1>
          <p className="mt-1 text-sm text-slate-500">{user?.profile.targetRole ? `Preparing for: ${user.profile.targetRole}` : 'Set a target role in your profile to get started.'}</p></div>
        <Link href="/interview/new" className="btn-primary">Start a new interview</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[['Interviews', data.totalInterviews], ['Completed', data.completedInterviews], ['Average score', data.averageScore], ['Best score', data.bestScore]].map(([k, v]) => (
          <div key={k} className="panel"><p className="text-sm text-slate-500">{k}</p><p className="stat mt-1">{v}</p></div>
        ))}
      </div>

      {data.progress.length === 0 ? (
        <EmptyState title="No finished interviews yet" hint="Complete one interview to see your score trend and topic breakdown.">
          <Link href="/interview/new" className="btn-primary">Set up your first interview</Link>
        </EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="panel"><h2 className="mb-4">Score by attempt</h2><ProgressChart data={data.progress} /></div>
          <div className="panel"><h2 className="mb-4">Average score by topic</h2><TopicChart data={data.topicPerformance} /></div>
        </div>
      )}

      {data.recent.length > 0 && (
        <div className="panel">
          <h2 className="mb-3">Recent interviews</h2>
          <ul className="divide-y divide-slate-100">
            {data.recent.map((i) => (
              <li key={i._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div><p className="font-medium text-ink">{i.role}</p><p className="text-slate-500">{label(i.interviewType)} · {label(i.difficulty)} · {formatDate(i.createdAt)}</p></div>
                <Link className="font-medium text-brand-600 underline" href={i.status === 'completed' ? `/interview/${i._id}/report` : `/interview/${i._id}`}>
                  {i.status === 'completed' ? 'View report' : i.status === 'draft' ? 'Start' : 'Resume'}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
export default function DashboardPage() { return <ProtectedRoute><Content /></ProtectedRoute>; }
