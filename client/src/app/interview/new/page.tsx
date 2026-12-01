'use client';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import { ErrorBox } from '@/components/ui';
import { interviewApi } from '@/services/api';
import { useAuth } from '@/store/AuthContext';

const ROLES = ['React Developer', 'MERN Developer', 'JavaScript Developer', 'Node.js Developer', 'Frontend Developer', 'Full-Stack Developer', 'Backend Developer'];

function Content() {
  const { user } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ role: '', difficulty: 'beginner', interviewType: 'mixed', duration: 20, totalQuestions: 5, skills: '', resumeContext: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Pre-fill from the profile.
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, role: f.role || user.profile.targetRole, skills: f.skills || user.profile.skills.join(', ') }));
  }, [user]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const { interview } = await interviewApi.create({
        ...form,
        duration: Number(form.duration),
        totalQuestions: Number(form.totalQuestions),
        skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
      });
      router.push(`/interview/${interview._id}`); // the room starts the interview (generates questions)
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <div className="page max-w-2xl">
      <form onSubmit={onSubmit} className="panel space-y-5">
        <div><h1>Set up your interview</h1><p className="mt-1 text-sm text-slate-500">The AI interviewer writes questions for exactly this setup.</p></div>
        <ErrorBox message={error} />
        <div><label htmlFor="role" className="label">Target role</label>
          <input id="role" list="roles" required className="input" value={form.role} onChange={set('role')} placeholder="e.g. React Developer" />
          <datalist id="roles">{ROLES.map((r) => <option key={r} value={r} />)}</datalist></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="difficulty" className="label">Difficulty</label>
            <select id="difficulty" className="input" value={form.difficulty} onChange={set('difficulty')}>
              <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div>
          <div><label htmlFor="type" className="label">Interview type</label>
            <select id="type" className="input" value={form.interviewType} onChange={set('interviewType')}>
              <option value="technical">Technical</option><option value="hr">HR</option><option value="behavioural">Behavioural</option><option value="mixed">Mixed</option></select></div>
          <div><label htmlFor="duration" className="label">Time limit (minutes)</label>
            <input id="duration" type="number" min={5} max={120} className="input" value={form.duration} onChange={set('duration')} /></div>
          <div><label htmlFor="count" className="label">Number of questions</label>
            <input id="count" type="number" min={1} max={20} className="input" value={form.totalQuestions} onChange={set('totalQuestions')} /></div>
        </div>
        <div><label htmlFor="skills" className="label">Skills to focus on</label>
          <input id="skills" className="input" value={form.skills} onChange={set('skills')} placeholder="React, Node.js, MongoDB (comma separated)" /></div>
        <div><label htmlFor="resume" className="label">Resume or project notes <span className="font-normal text-slate-400">(optional)</span></label>
          <textarea id="resume" className="input min-h-[100px]" maxLength={5000} value={form.resumeContext} onChange={set('resumeContext')} placeholder="Paste a few lines from your resume so questions can reference your experience." /></div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Create interview'}</button>
      </form>
    </div>
  );
}
export default function NewInterviewPage() { return <ProtectedRoute><Content /></ProtectedRoute>; }
