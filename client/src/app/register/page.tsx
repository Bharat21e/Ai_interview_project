'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { ErrorBox } from '@/components/ui';
import { useAuth } from '@/store/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await register(form.name, form.email, form.password); router.push('/profile?welcome=1'); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="page max-w-md">
      <form onSubmit={onSubmit} className="panel space-y-4">
        <h1>Create your account</h1>
        <ErrorBox message={error} />
        <div><label htmlFor="name" className="label">Name</label>
          <input id="name" required minLength={2} autoComplete="name" className="input" value={form.name} onChange={set('name')} /></div>
        <div><label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" className="input" value={form.email} onChange={set('email')} /></div>
        <div><label htmlFor="password" className="label">Password</label>
          <input id="password" type="password" required minLength={8} autoComplete="new-password" className="input" value={form.password} onChange={set('password')} />
          <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p></div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="text-sm">Already registered? <Link href="/login" className="font-medium text-brand-600 underline">Log in</Link></p>
      </form>
    </div>
  );
}
