'use client';
import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import { ErrorBox } from '@/components/ui';
import { authApi } from '@/services/api';
import { useAuth } from '@/store/AuthContext';

function Form() {
  const { user, setUser } = useAuth();
  const welcome = useSearchParams().get('welcome');
  const [form, setForm] = useState({ name: '', targetRole: '', experienceLevel: 'fresher', skills: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) setForm({ name: user.name, targetRole: user.profile.targetRole, experienceLevel: user.profile.experienceLevel, skills: user.profile.skills.join(', ') });
  }, [user]);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setMsg(''); setError('');
    try {
      const { user: u } = await authApi.updateProfile({ ...form, skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean) });
      setUser(u); setMsg('Profile saved.');
    } catch (err) { setError((err as Error).message); }
  }

  return (
    <div className="page max-w-xl">
      <form onSubmit={onSubmit} className="panel space-y-4">
        <h1>Your profile</h1>
        {welcome && <div className="alert-info">Account created. Add your target role so new interviews are pre-filled.</div>}
        <ErrorBox message={error} />{msg && <p role="status" className="text-sm text-emerald-700">{msg}</p>}
        <div><label htmlFor="name" className="label">Name</label><input id="name" required className="input" value={form.name} onChange={set('name')} /></div>
        <div><label className="label">Email</label><input className="input bg-slate-50" value={user?.email ?? ''} disabled /></div>
        <div><label htmlFor="role" className="label">Target role</label><input id="role" className="input" value={form.targetRole} onChange={set('targetRole')} placeholder="e.g. MERN Developer" /></div>
        <div><label htmlFor="exp" className="label">Experience level</label>
          <select id="exp" className="input" value={form.experienceLevel} onChange={set('experienceLevel')}>
            <option value="fresher">Fresher</option><option value="junior">Junior (0–2 yrs)</option><option value="mid">Mid (2–5 yrs)</option><option value="senior">Senior (5+ yrs)</option></select></div>
        <div><label htmlFor="skills" className="label">Skills</label><input id="skills" className="input" value={form.skills} onChange={set('skills')} placeholder="React, Node.js, MongoDB" /></div>
        <button className="btn-primary">Save profile</button>
      </form>
    </div>
  );
}
function Content() { return <Suspense><Form /></Suspense>; }
export default function ProfilePage() { return <ProtectedRoute><Content /></ProtectedRoute>; }
