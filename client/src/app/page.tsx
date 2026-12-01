'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/store/AuthContext';

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && user) router.replace('/dashboard'); }, [loading, user, router]);

  return (
    <div className="page py-16">
      <h1 className="max-w-2xl text-3xl sm:text-5xl sm:leading-tight">Walk into your next interview having already answered the hard questions.</h1>
      <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
        Pick a role and a difficulty. An AI interviewer asks one question at a time, scores each answer on five skills,
        shows what you missed, and tracks your progress across attempts.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/register" className="btn-primary px-5 py-2.5">Start a practice interview</Link>
        <Link href="/demo" className="btn-secondary px-5 py-2.5">Try the free demo</Link>
        <Link href="/login" className="btn-secondary px-5 py-2.5">I already have an account</Link>
      </div>
      <dl className="mt-14 grid max-w-3xl gap-6 text-sm sm:grid-cols-3">
        <div><dt className="font-semibold text-ink">Technical, HR and behavioural</dt><dd className="mt-1 text-slate-600">Or a mix, set to your level and your target role.</dd></div>
        <div><dt className="font-semibold text-ink">Type or speak your answers</dt><dd className="mt-1 text-slate-600">Dictation works in browsers that support speech recognition.</dd></div>
        <div><dt className="font-semibold text-ink">Feedback you can act on</dt><dd className="mt-1 text-slate-600">Missed concepts, a model answer and topics to study next.</dd></div>
      </dl>
    </div>
  );
}
