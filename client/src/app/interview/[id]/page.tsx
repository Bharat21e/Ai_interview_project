'use client';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import AnswerInput from '@/components/interview/AnswerInput';
import CandidateCamera from '@/components/interview/CandidateCamera';
import FeedbackCard from '@/components/interview/FeedbackCard';
import InterviewerAvatar from '@/components/interview/InterviewerAvatar';
import Timer from '@/components/interview/Timer';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import { ErrorBox, Spinner } from '@/components/ui';
import { speak, stopSpeaking, useSpeechRecognition } from '@/hooks/useSpeech';
import { label } from '@/lib/format';
import { interviewApi } from '@/services/api';
import type { Evaluation, InterviewDetail } from '@/types';

const SILENCE_MS = 3500; // in hands-free mode, this much quiet after you speak = "I'm done answering"

function Room() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [detail, setDetail] = useState<InterviewDetail | null>(null);
  const [text, setText] = useState('');
  const [sound, setSound] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  // Refs hold the latest values for timers and speech callbacks (which would otherwise see stale state).
  const startedQ = useRef(Date.now());
  const textRef = useRef('');
  const modeRef = useRef<'text' | 'voice'>('text');
  const handsFreeRef = useRef(false);
  const soundRef = useRef(true);
  const detailRef = useRef<InterviewDetail | null>(null);
  const silenceTimer = useRef<ReturnType<typeof setTimeout>>();
  const token = useRef(0); // bumps whenever the conversation moves on, so old speech callbacks do nothing
  const submitRef = useRef<(skipped: boolean) => void>(() => {});
  const nextRef = useRef<(followUp: boolean) => void>(() => {});
  detailRef.current = detail;
  handsFreeRef.current = handsFree;
  soundRef.current = sound;

  const updateText = useCallback((v: string, mode?: 'text' | 'voice') => {
    textRef.current = v; setText(v);
    if (mode) modeRef.current = mode;
  }, []);

  // One microphone for the whole room. Each finished sentence is appended; silence then auto-submits (hands-free).
  const mic = useSpeechRecognition((chunk) => {
    updateText((textRef.current ? textRef.current + ' ' : '') + chunk, 'voice');
    if (handsFreeRef.current) {
      clearTimeout(silenceTimer.current);
      silenceTimer.current = setTimeout(() => { if (textRef.current.trim()) submitRef.current(false); }, SILENCE_MS);
    }
  });

  const say = useCallback((t: string, onDone?: () => void) =>
    speak(t, { onStart: () => setSpeaking(true), onEnd: () => { setSpeaking(false); onDone?.(); } }), []);

  const finish = useCallback(async () => {
    token.current++; stopSpeaking(); mic.stop();
    setBusy('Building your report…');
    try { await interviewApi.complete(id); router.replace(`/interview/${id}/report`); }
    catch (e) { setError((e as Error).message); setBusy(''); }
  }, [id, router]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load. Draft interviews are started here, which makes the AI generate the questions.
  useEffect(() => {
    (async () => {
      try {
        let d = await interviewApi.get(id);
        if (d.interview.status === 'completed') return router.replace(`/interview/${id}/report`);
        if (d.interview.status === 'draft') { setBusy('The AI interviewer is preparing your questions…'); d = await interviewApi.start(id); }
        setDetail(d); setBusy('');
      } catch (e) { setError((e as Error).message); setBusy(''); }
    })();
  }, [id, router]);

  const current = detail?.questions.find((q) => q.order === detail.interview.currentOrder);
  const answer = detail?.answers.find((a) => a.questionId === current?._id);

  // A new question appears: reset the answer box, the interviewer asks it aloud, then (hands-free) starts listening.
  useEffect(() => {
    if (!current) return;
    updateText(''); startedQ.current = Date.now(); clearTimeout(silenceTimer.current);
    const answered = detailRef.current?.answers.some((a) => a.questionId === current._id);
    const t = ++token.current;
    if (!answered) {
      const listenAfter = () => { if (token.current === t && handsFreeRef.current) mic.start(); };
      if (soundRef.current) say(current.questionText, listenAfter); else listenAfter();
    }
    return () => { token.current++; stopSpeaking(); setSpeaking(false); mic.stop(); clearTimeout(silenceTimer.current); };
  }, [current?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (mic.error) setHandsFree(false); }, [mic.error]);

  /** The interviewer reacts out loud, then (hands-free) moves on to the next question by itself. */
  function reply(ev: Evaluation, skipped: boolean) {
    const d = detailRef.current;
    const last = d ? d.interview.currentOrder + 1 >= d.interview.totalQuestions : false;
    const tip = ev.overallScore >= 70 && ev.strengths[0] ? `Good: ${ev.strengths[0]}` : ev.improvements[0] ? `To improve: ${ev.improvements[0]}` : '';
    const msg = skipped
      ? 'No problem, let us move on.'
      : `Thanks. I would score that ${ev.overallScore} out of 100. ${tip} ${last ? 'That was the last question. Let me prepare your report.' : 'Here is the next question.'}`;
    const t = ++token.current;
    say(msg.slice(0, 320), () => { if (token.current === t && handsFreeRef.current) setTimeout(() => nextRef.current(false), 400); });
  }

  async function submit(skipped: boolean) {
    const q = current;
    if (!q) return;
    clearTimeout(silenceTimer.current); mic.stop(); token.current++; stopSpeaking(); setSpeaking(false);
    setBusy(skipped ? 'Skipping…' : 'Alex is evaluating your answer…'); setError('');
    try {
      const res = await interviewApi.answer(id, {
        questionId: q._id, answerText: textRef.current, answerMode: modeRef.current, skipped,
        duration: Math.round((Date.now() - startedQ.current) / 1000),
      });
      setDetail((d) => d && { ...d, answers: [...d.answers, { ...res.answer, evaluation: res.evaluation }] });
      setBusy('');
      if (handsFreeRef.current) reply(res.evaluation, skipped);
    } catch (e) { setError((e as Error).message); setBusy(''); }
  }
  submitRef.current = submit;

  async function next(followUp: boolean) {
    token.current++; stopSpeaking(); setSpeaking(false); mic.stop();
    setBusy(followUp ? 'Thinking of a follow-up…' : 'Loading…'); setError('');
    try {
      const res = await interviewApi.next(id, followUp);
      if (res.done) return finish();
      setDetail(res);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy((b) => (b === 'Building your report…' ? b : '')); }
  }
  nextRef.current = next;

  function toggleHandsFree(on: boolean) {
    setHandsFree(on); handsFreeRef.current = on;
    if (on) {
      setSound(true); soundRef.current = true;
      if (current && !answer) { // restart this question in conversation mode
        updateText('');
        const t = ++token.current;
        say(current.questionText, () => { if (token.current === t && handsFreeRef.current) mic.start(); });
      }
    } else { mic.stop(); clearTimeout(silenceTimer.current); }
  }

  function toggleMic() {
    if (mic.listening) { mic.stop(); clearTimeout(silenceTimer.current); } else { stopSpeaking(); setSpeaking(false); mic.start(); }
  }

  if (!detail) return error ? <div className="page"><ErrorBox message={error} /></div> : <Spinner text={busy || 'Loading…'} />;
  if (!current) return <div className="page"><ErrorBox message="No active question found." /></div>;

  const { interview } = detail;
  const isLast = interview.currentOrder + 1 >= interview.totalQuestions;
  const status = busy ? '' : speaking ? 'Alex is speaking…' : mic.listening && handsFree ? 'Your turn: answer out loud. When you pause, Alex will reply and ask the next question.' : '';

  return (
    <div className="page max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl sm:text-2xl">{interview.role}</h1>
          <p className="text-sm text-slate-500">Question {interview.currentOrder + 1} of {interview.totalQuestions} · {label(interview.difficulty)}</p></div>
        {interview.startedAt && <Timer startedAt={interview.startedAt} durationMin={interview.duration} onExpire={finish} />}
      </div>
      <div className="h-1.5 rounded-full bg-slate-200"><div className="h-1.5 rounded-full bg-brand-500 transition-all" style={{ width: `${((interview.currentOrder + (answer ? 1 : 0)) / interview.totalQuestions) * 100}%` }} /></div>

      <section aria-label="Video interview" className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <InterviewerAvatar speaking={speaking} listening={mic.listening} />
          <CandidateCamera />
        </div>
        <div className="panel !p-4 space-y-2">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1" checked={handsFree} disabled={!mic.supported} onChange={(e) => toggleHandsFree(e.target.checked)} />
            <span><b className="text-ink">Hands-free conversation</b><br />
              {mic.supported
                ? 'Alex asks the question, listens while you speak, gives short spoken feedback, then asks the next question automatically.'
                : 'Needs voice input. Open this page in Chrome or Edge to use it.'}</span>
          </label>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button type="button" className="btn-secondary !py-1.5" onClick={() => { mic.stop(); const t = ++token.current; say(current.questionText, () => { if (token.current === t && handsFreeRef.current && !answer) mic.start(); }); }}>Replay question</button>
            <label className="flex items-center gap-2"><input type="checkbox" checked={sound} onChange={(e) => { setSound(e.target.checked); if (!e.target.checked) { stopSpeaking(); setSpeaking(false); } }} /> Interviewer voice on</label>
          </div>
          {status && <p role="status" className="alert-info">{status}</p>}
          {mic.error && <ErrorBox message={mic.error} />}
        </div>
      </section>

      <section className="panel space-y-3">
        <div className="flex flex-wrap gap-2"><span className="chip">{current.topic}</span><span className="chip">{label(current.questionType)}</span>{current.isFollowUp && <span className="chip-warn">Follow-up</span>}</div>
        <p className="text-lg font-medium leading-relaxed text-ink">{current.questionText}</p>
      </section>

      <ErrorBox message={error} />
      {busy && <Spinner text={busy} />}

      {!answer && !busy && (
        <section className="panel space-y-4">
          <AnswerInput value={text} onChange={(v) => updateText(v, 'text')} micSupported={mic.supported} listening={mic.listening} onToggleMic={toggleMic} />
          <div className="flex flex-wrap justify-between gap-2">
            <button className="btn-secondary" onClick={() => submit(true)}>Skip question</button>
            <button className="btn-primary" disabled={!text.trim()} onClick={() => submit(false)}>{handsFree ? 'I’m done answering' : 'Submit answer'}</button>
          </div>
        </section>
      )}

      {answer && !busy && (
        <>
          <section className="panel">{answer.evaluation && <FeedbackCard ev={answer.evaluation} skipped={answer.skipped} />}</section>
          <div className="flex flex-wrap justify-end gap-2">
            {!current.isFollowUp && !answer.skipped && <button className="btn-secondary" onClick={() => next(true)}>Ask a follow-up</button>}
            {isLast
              ? <button className="btn-primary" onClick={finish}>Finish and see report</button>
              : <button className="btn-primary" onClick={() => next(false)}>Next question</button>}
          </div>
        </>
      )}
      {!busy && <div className="text-right"><button className="text-sm text-slate-500 underline" onClick={finish}>End interview now</button></div>}
    </div>
  );
}
export default function InterviewRoomPage() { return <ProtectedRoute><Room /></ProtectedRoute>; }
