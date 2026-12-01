'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import CandidateCamera from '@/components/interview/CandidateCamera';
import InterviewerAvatar from '@/components/interview/InterviewerAvatar';
import { speak, stopSpeaking, useSpeechRecognition } from '@/hooks/useSpeech';
import { DEMO_QUESTIONS, DEMO_SECONDS, scoreAnswer } from '@/lib/demo';
import { mmss, scoreTone } from '@/lib/format';

const SILENCE_MS = 3500;
type Result = { q: string; score: number; missing: string[] };

export default function DemoPage() {
  const [phase, setPhase] = useState<'intro' | 'running' | 'done'>('intro');
  const [idx, setIdx] = useState(0);
  const [text, setText] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [left, setLeft] = useState(DEMO_SECONDS);
  const [note, setNote] = useState('');

  const textRef = useRef('');
  const idxRef = useRef(0);
  const resultsRef = useRef<Result[]>([]);
  const token = useRef(0);
  const silence = useRef<ReturnType<typeof setTimeout>>();
  const submitRef = useRef<(skipped: boolean) => void>(() => {});
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  idxRef.current = idx;

  const setAnswer = useCallback((v: string) => { textRef.current = v; setText(v); }, []);
  const say = useCallback((t: string, done?: () => void) =>
    speak(t, { onStart: () => setSpeaking(true), onEnd: () => { setSpeaking(false); done?.(); } }), []);

  const mic = useSpeechRecognition((chunk) => {
    setAnswer((textRef.current ? textRef.current + ' ' : '') + chunk);
    clearTimeout(silence.current);
    silence.current = setTimeout(() => { if (textRef.current.trim()) submitRef.current(false); }, SILENCE_MS);
  });

  const finish = useCallback(() => {
    token.current++; clearTimeout(silence.current); stopSpeaking(); setSpeaking(false); mic.stop();
    setPhase('done');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function begin() {
    resultsRef.current = []; setResults([]); setLeft(DEMO_SECONDS); setNote('');
    setIdx(0); idxRef.current = 0; setAnswer(''); setPhase('running');
  }

  // Overall time limit for the demo.
  useEffect(() => {
    if (phase !== 'running') return;
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [phase]);
  useEffect(() => { if (phase === 'running' && left <= 0) finish(); }, [left, phase, finish]);

  // Alex asks the current question aloud, then starts listening.
  useEffect(() => {
    if (phase !== 'running') return;
    setAnswer('');
    const t = ++token.current;
    say(DEMO_QUESTIONS[idx].q, () => { if (token.current === t && phaseRef.current === 'running') mic.start(); });
    return () => { token.current++; stopSpeaking(); setSpeaking(false); mic.stop(); clearTimeout(silence.current); };
  }, [phase, idx]); // eslint-disable-line react-hooks/exhaustive-deps

  function submit(skipped: boolean) {
    const i = idxRef.current;
    clearTimeout(silence.current); mic.stop(); token.current++; stopSpeaking();
    const r = skipped ? { score: 0, missing: DEMO_QUESTIONS[i].concepts, tip: 'No problem, let us move on.' } : scoreAnswer(textRef.current, DEMO_QUESTIONS[i].concepts);
    resultsRef.current = [...resultsRef.current, { q: DEMO_QUESTIONS[i].q, score: r.score, missing: r.missing }];
    setResults(resultsRef.current);
    const last = i + 1 >= DEMO_QUESTIONS.length;
    const msg = skipped ? r.tip : `You scored ${r.score} out of 100. ${r.tip} ${last ? 'That was the last question. Here is your summary.' : 'Here is the next question.'}`;
    setNote(msg);
    const t = ++token.current;
    say(msg, () => {
      if (token.current !== t) return;
      if (last) finish(); else setIdx(i + 1);
    });
  }
  submitRef.current = submit;

  const avg = results.length ? Math.round(results.reduce((a, r) => a + r.score, 0) / results.length) : 0;

  if (phase === 'intro') {
    return (
      <div className="page max-w-2xl space-y-5">
        <div><span className="chip">Free demo · no account needed</span><h1 className="mt-3">Try a 3-minute AI interview</h1></div>
        <div className="panel space-y-3 text-sm leading-relaxed">
          <p>Alex, your AI interviewer, will ask <b>3 sample questions</b> out loud. Answer by speaking. When you pause, Alex scores you, gives one tip and asks the next question.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Takes about 3 minutes (the demo stops at {mmss(DEMO_SECONDS)}).</li>
            <li>Works best in Chrome or Edge with your microphone allowed. You can also type.</li>
            <li>Nothing is saved or sent to a server. Your camera, if used, never leaves your device.</li>
          </ul>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary px-5 py-2.5" onClick={begin}>Start the free demo</button>
          <Link href="/register" className="btn-secondary px-5 py-2.5">Create a free account</Link>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      <div className="page max-w-2xl space-y-5">
        <h1>Demo complete</h1>
        <div className="panel flex items-center gap-6">
          <div><p className="text-sm text-slate-500">Demo score</p><p className="stat">{avg}<span className="text-lg text-slate-400">/100</span></p></div>
          <p className="text-sm leading-relaxed">That was a quick keyword-based demo. The full app uses the real AI to judge accuracy, communication and more, and saves your progress.</p>
        </div>
        <div className="space-y-3">
          {results.map((r, i) => (
            <div key={i} className="panel flex items-start justify-between gap-3 text-sm">
              <div><p className="font-medium text-ink">{r.q}</p>{r.missing.length > 0 && <p className="mt-1 text-amber-800">Missed: {r.missing.join(', ')}</p>}</div>
              <span className={`rounded-md px-2 py-0.5 font-semibold ${scoreTone(r.score)}`}>{r.score}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/register" className="btn-primary px-5 py-2.5">Sign up to practise your own role</Link>
          <button className="btn-secondary px-5 py-2.5" onClick={begin}>Try the demo again</button>
        </div>
      </div>
    );
  }

  const q = DEMO_QUESTIONS[idx];
  return (
    <div className="page max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl sm:text-2xl">Free demo interview</h1><p className="text-sm text-slate-500">Question {idx + 1} of {DEMO_QUESTIONS.length}</p></div>
        <span className={`rounded-md px-2.5 py-1 text-sm font-semibold tabular-nums ${left < 30 ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'}`} aria-label="Time remaining">{mmss(left)}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2"><InterviewerAvatar speaking={speaking} listening={mic.listening} /><CandidateCamera /></div>
      {mic.error && <div role="alert" className="alert-error">{mic.error}</div>}
      {!speaking && mic.listening && <p role="status" className="alert-info">Your turn: answer out loud. When you pause, Alex will reply and ask the next question.</p>}
      {note && !mic.listening && <p role="status" className="alert-info">{note}</p>}
      <section className="panel space-y-3"><span className="chip">{q.topic}</span><p className="text-lg font-medium leading-relaxed text-ink">{q.q}</p></section>
      <section className="panel space-y-3">
        <label htmlFor="ans" className="label">Your answer {mic.listening && <span className="chip-warn ml-2">Listening…</span>}</label>
        <textarea id="ans" className="input min-h-[120px]" value={text} onChange={(e) => setAnswer(e.target.value)} placeholder={mic.supported ? 'Speak your answer, or type it here…' : 'Type your answer here…'} />
        <div className="flex flex-wrap justify-between gap-2">
          <button className="btn-secondary" onClick={() => submit(true)}>Skip</button>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={finish}>End demo</button>
            <button className="btn-primary" disabled={!text.trim()} onClick={() => submit(false)}>I’m done answering</button>
          </div>
        </div>
      </section>
    </div>
  );
}
