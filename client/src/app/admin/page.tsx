'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import { EmptyState, ErrorBox, ScoreBadge, Spinner } from '@/components/ui';
import { formatDateTime, label } from '@/lib/format';
import { adminApi } from '@/services/api';
import { useAuth } from '@/store/AuthContext';
import type { AdminInterview, AdminStats, AdminUsage, AdminUser } from '@/types';

function Panel() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [usage, setUsage] = useState<AdminUsage | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [interviews, setInterviews] = useState<AdminInterview[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadUsers = useCallback((q = '') => adminApi.users(q).then((r) => setUsers(r.users)), []);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    Promise.all([adminApi.stats().then(setStats), adminApi.usage().then(setUsage), adminApi.interviews().then((r) => setInterviews(r.interviews)), loadUsers()])
      .catch((e) => setError(e.message));
  }, [user, loadUsers]);

  if (user?.role !== 'admin') {
    return <div className="page"><EmptyState title="Admins only" hint="Your account doesn’t have access to this page."><Link href="/dashboard" className="btn-primary">Back to dashboard</Link></EmptyState></div>;
  }
  if (error) return <div className="page"><ErrorBox message={error} /></div>;
  if (!stats || !usage) return <Spinner />;

  async function change(u: AdminUser, body: { role?: 'user' | 'admin'; isActive?: boolean }, text: string) {
    if (!window.confirm(`${text} ${u.email}?`)) return;
    setError(''); setNotice('');
    try { await adminApi.updateUser(u.id, body); await loadUsers(search); setNotice(`Updated ${u.email}.`); }
    catch (e) { setError((e as Error).message); }
  }

  const failRate = stats.aiCalls ? Math.round((stats.aiFailures / stats.aiCalls) * 100) : 0;
  const cards: [string, string | number][] = [
    ['Total users', stats.users], ['New today', stats.newToday], ['New (7 days)', stats.newThisWeek],
    ['Interviews', `${stats.completed}/${stats.interviews} done`], ['Average score', stats.averageScore],
    ['AI calls (24h)', stats.aiLast24h], ['AI calls total', stats.aiCalls], ['Question sets reused (cache)', stats.cacheHits], ['AI failure rate', `${failRate}%`],
  ];

  return (
    <div className="page space-y-6">
      <div><h1>Admin</h1><p className="mt-1 text-sm text-slate-500">Users, interviews and AI usage across the platform.</p></div>
      <ErrorBox message={error} />{notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map(([k, v]) => <div key={k} className="panel"><p className="text-sm text-slate-500">{k}</p><p className="stat mt-1">{v}</p></div>)}
      </div>

      <div className="panel">
        <h2 className="mb-1">Most practised courses (roles)</h2>
        <p className="mb-3 text-sm text-slate-500">What candidates select when they set up an interview.</p>
        {stats.popularRoles.length === 0 ? <p className="text-sm text-slate-500">No interviews yet.</p> : (
          <ul className="space-y-3">
            {stats.popularRoles.map((r) => (
              <li key={r.role}>
                <div className="mb-1 flex justify-between text-sm"><span className="font-medium text-ink">{r.role}</span><span>{r.interviews} interview{r.interviews === 1 ? '' : 's'} · {r.users} user{r.users === 1 ? '' : 's'}</span></div>
                <div className="h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-sun-500" style={{ width: `${Math.round((r.interviews / stats.popularRoles[0].interviews) * 100)}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel">
        <h2 className="mb-1">AI usage, last 14 days</h2>
        <p className="mb-4 text-sm text-slate-500">{usage.byTask.map((t) => `${label(t.task)}: ${t.calls}`).join(' · ') || 'No AI calls recorded yet.'}</p>
        {usage.daily.length > 0 && (
          <div className="h-60 w-full" role="img" aria-label="Bar chart of AI calls and failures per day">
            <ResponsiveContainer>
              <BarChart data={usage.daily} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} tickFormatter={(d: string) => d.slice(5)} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip /><Legend />
                <Bar dataKey="calls" name="Calls" fill="#0e7c86" radius={[4, 4, 0, 0]} />
                <Bar dataKey="failures" name="Failures" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="panel space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2>Users</h2>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); loadUsers(search).catch((er) => setError(er.message)); }}>
            <label htmlFor="q" className="sr-only">Search users</label>
            <input id="q" className="input w-56" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button className="btn-secondary">Search</button>
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-600"><tr>{['Name / email', 'Joined (date & time)', 'Courses practised', 'Interviews', 'Account', ''].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-3 py-2"><p className="font-medium text-ink">{u.name}</p><p className="text-slate-500">{u.email}</p></td>
                  <td className="whitespace-nowrap px-3 py-2">{formatDateTime(u.createdAt)}</td>
                  <td className="px-3 py-2">{u.practised.length ? <div className="flex flex-wrap gap-1">{u.practised.map((p) => <span key={p.role} className="chip">{p.role}{p.count > 1 ? ` ×${p.count}` : ''}</span>)}</div> : <span className="text-slate-400">None yet</span>}{u.lastPractice && <p className="mt-1 text-xs text-slate-500">Last: {formatDateTime(u.lastPractice)}</p>}</td>
                  <td className="px-3 py-2">{u.interviews}</td>
                  <td className="px-3 py-2">{u.role === 'admin' ? <span className="chip">Admin</span> : 'User'}{!u.isActive && <span className="chip-warn ml-1">Disabled</span>}</td>
                  <td className="px-3 py-2 text-right">
                    {u.id !== user.id && (
                      <div className="flex justify-end gap-2">
                        <button className="btn-secondary !px-3 !py-1" onClick={() => change(u, { role: u.role === 'admin' ? 'user' : 'admin' }, u.role === 'admin' ? 'Remove admin rights from' : 'Make admin')}>{u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>
                        <button className="btn-secondary !px-3 !py-1" onClick={() => change(u, { isActive: !u.isActive }, u.isActive ? 'Disable' : 'Enable')}>{u.isActive ? 'Disable' : 'Enable'}</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">No users match that search.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel space-y-3">
        <h2>Latest interviews</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-600"><tr>{['Candidate', 'Course (role)', 'Type', 'Status', 'Date & time', 'Score'].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {interviews.map((i) => (
                <tr key={i._id}>
                  <td className="px-3 py-2">{i.user?.email ?? 'Deleted user'}</td><td className="px-3 py-2">{i.role}</td>
                  <td className="px-3 py-2">{label(i.interviewType)} · {label(i.difficulty)}</td><td className="px-3 py-2">{label(i.status)}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatDateTime(i.createdAt)}</td><td className="px-3 py-2">{i.overallScore != null ? <ScoreBadge score={i.overallScore} /> : '-'}</td>
                </tr>
              ))}
              {interviews.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">No interviews yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
export default function AdminPage() { return <ProtectedRoute><Panel /></ProtectedRoute>; }