'use client'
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
import type { Answer, Evaluation, InterviewDetail } from '@/types';

/** One answer kept in the browser until the end of the interview. */
type LocalAnswer = { answerText: string; answerMode: 'text' | 'voice'; duration: number; skipped: boolean };
const localAnswer = (qid: string, a: LocalAnswer): Answer => ({ _id: `local-${qid}`, questionId: qid, answerText: a.answerText, answerMode: a.answerMode, skipped: a.skipped, evaluation: null });

const SILENCE_MS = 3500; // in hands-free mode, this much quiet after you speak = "I'm done answering"

function Room() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [detail, setDetail] = useState<InterviewDetail | null>(null);
  const [text, setText] = useState('');
  const [sound, setSound] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [lang, setLang] = useState('en-IN'); // language your voice is recognised in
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
  const finishing = useRef(false);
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
  }, { lang, onActivity: () => clearTimeout(silenceTimer.current) });

  // "End mode": answers fill ONE JSON object { questionId: { answerText, ... } } kept in this browser (and copied to
  // localStorage so a refresh doesn't lose them). Nothing is sent until the last question: then it all goes in one request.
  const draft = useRef<Record<string, LocalAnswer>>({});
  const draftKey = `interviewai:draft:${id}`;
  const saveDraft = () => { try { localStorage.setItem(draftKey, JSON.stringify({ answers: draft.current })); } catch { /* storage full or blocked */ } };
  function applyDraft(d: InterviewDetail): InterviewDetail {
    if (d.interview.evaluationMode !== 'end') return d;
    try { draft.current = JSON.parse(localStorage.getItem(draftKey) ?? '{}').answers ?? {}; } catch { draft.current = {}; }
    const onServer = new Set(d.answers.map((a) => a.questionId));
    const answers = [...d.answers, ...Object.entries(draft.current).filter(([qid]) => !onServer.has(qid)).map(([qid, a]) => localAnswer(qid, a))];
    const done = new Set(answers.map((a) => a.questionId));
    const firstOpen = [...d.questions].sort((x, y) => x.order - y.order).find((q) => !done.has(q._id));
    return { ...d, answers, interview: { ...d.interview, currentOrder: firstOpen ? firstOpen.order : Math.max(0, d.questions.length - 1) } };
  }

  const say = useCallback((t: string, onDone?: () => void) =>
    speak(t, { onStart: () => setSpeaking(true), onEnd: () => { setSpeaking(false); onDone?.(); } }), []);

  const finish = useCallback(async () => {
    if (finishing.current) return; // ignore double clicks
    finishing.current = true;
    token.current++; stopSpeaking(); mic.stop();
    setError('');
    setBusy(detailRef.current?.interview.evaluationMode === 'end'
      ? 'Alex is evaluating all your answers together. This can take up to a minute…'
      : 'Building your report…');
    try {
      if (detailRef.current?.interview.evaluationMode === 'end') {
        const answers = Object.entries(draft.current).map(([questionId, a]) => ({ questionId, ...a }));
        await interviewApi.submitAll(id, answers); // ONE request: save everything, evaluate everything, build the report
        try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
      } else {
        await interviewApi.complete(id);
      }
      router.replace(`/interview/${id}/report`);
    }
    catch (e) { setError((e as Error).message + ' Press “Finish” to try again.'); setBusy(''); finishing.current = false; }
  }, [id, router]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load. Draft interviews are started here, which makes the AI generate the questions.
  const loadedFor = useRef(''); // React dev mode runs effects twice: this stops a double start (which would waste AI quota)
  useEffect(() => {
    if (loadedFor.current === id) return;
    loadedFor.current = id;
    (async () => {
      try {
        let d = await interviewApi.get(id);
        if (d.interview.status === 'completed') return router.replace(`/interview/${id}/report`);
                if (d.interview.status === 'draft') {
          setBusy('The AI interviewer is preparing your questions… please wait.');
          const slow = setTimeout(() => setBusy('It’s taking time, please wait some time. The AI is busy, so this can take up to 1 minute. Please keep this page open.'), 15000);
          try { d = await interviewApi.start(id); } // ONE request: all the questions
          catch (e) { // no answer in time: go back to "New interview" with a "please try again" message
            clearTimeout(slow);
            try { sessionStorage.setItem('interviewai:notice', (e as Error).message); } catch { /* ignore */ }
            router.replace('/interview/new');
            return;
          }
          clearTimeout(slow);
        } { setBusy('The AI interviewer is preparing your questions…'); d = await interviewApi.start(id); }
        setDetail(applyDraft(d)); setBusy('');
      } catch (e) { setError((e as Error).message); setBusy(''); }
    })();
  }, [id, router]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = detail?.questions.find((q) => q.order === detail.interview.currentOrder);
  const answer = detail?.answers.find((a) => a.questionId === current?._id);

  // A new question appears: reset the answer box, the interviewer asks it aloud, then (hands-free) starts listening.
  useEffect(() => {
    if (!current) return;
    updateText(''); startedQ.current = Date.now(); clearTimeout(silenceTimer.current);
    const answered = detailRef.current?.answers.some((a) => a.questionId === current._id);
    const t = ++token.current;
    if (!answered) {
      const listenAfter = () => { if (token.current === t && handsFreeRef.current && current.questionType !== 'coding') mic.start(); };
      if (soundRef.current) say(current.questionText, listenAfter); else listenAfter();
    }
    return () => { token.current++; stopSpeaking(); setSpeaking(false); mic.stop(); clearTimeout(silenceTimer.current); };
  }, [current?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (mic.error) setHandsFree(false); }, [mic.error]);

  /** The interviewer reacts out loud, then (hands-free) moves on to the next question by itself. */
  function reply(ev: Evaluation | null, skipped: boolean) {
    const d = detailRef.current;
    const last = d ? d.interview.currentOrder + 1 >= d.interview.totalQuestions : false;
    const tip = ev ? (ev.overallScore >= 70 && ev.strengths[0] ? `Good: ${ev.strengths[0]}` : ev.improvements[0] ? `To improve: ${ev.improvements[0]}` : '') : '';
    const closing = last ? 'That was the last question. Let me evaluate your answers and prepare your report.' : 'Here is the next question.';
    const msg = skipped
      ? 'No problem, let us move on.'
      : ev ? `Thanks. I would score that ${ev.overallScore} out of 100. ${tip} ${closing}` : `Thanks, I have saved your answer. ${closing}`;
    const t = ++token.current;
    say(msg.slice(0, 320), () => { if (token.current === t && handsFreeRef.current) setTimeout(() => nextRef.current(false), 400); });
  }

  async function submit(skipped: boolean) {
    const q = current;
    if (!q) return;
    clearTimeout(silenceTimer.current); mic.stop(); token.current++; stopSpeaking(); setSpeaking(false);
    if (detailRef.current?.interview.evaluationMode === 'end') { // no request: just store the answer in the JSON object
      const a: LocalAnswer = { answerText: skipped ? '' : textRef.current, answerMode: modeRef.current, skipped, duration: Math.round((Date.now() - startedQ.current) / 1000) };
      draft.current[q._id] = a; saveDraft();
      setDetail((d) => d && { ...d, answers: [...d.answers.filter((x) => x.questionId !== q._id), localAnswer(q._id, a)] });
      if (handsFreeRef.current) reply(null, skipped);
      return;
    }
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
    if (detailRef.current?.interview.evaluationMode === 'end') { // move on locally; the last question sends everything
      const d = detailRef.current;
      if (d.interview.currentOrder + 1 >= d.interview.totalQuestions) { finish(); return; }
      setDetail((x) => x && { ...x, interview: { ...x.interview, currentOrder: x.interview.currentOrder + 1 } });
      return;
    }
    setBusy(followUp ? 'Thinking of a follow-up…' : 'Loading…'); setError('');
    try {
      const res = await interviewApi.next(id, followUp);
      if (res.done) return finish();
      setDetail(res);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy((b) => (finishing.current ? b : '')); }
  }
  nextRef.current = next;

  function toggleHandsFree(on: boolean) {
    setHandsFree(on); handsFreeRef.current = on;
    if (on) {
      setSound(true); soundRef.current = true;
      if (current && !answer) { // restart this question in conversation mode
        updateText('');
        const t = ++token.current;
        say(current.questionText, () => { if (token.current === t && handsFreeRef.current && current.questionType !== 'coding') mic.start(); });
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

      {interview.evaluationMode === 'end' && <p className="text-xs text-slate-500">Your answers are kept in this browser as you go and sent together in one request when you finish. Don’t clear your browser data until then.</p>}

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
            <label className="flex items-center gap-2">Voice language
              <select className="input !w-auto !py-1" value={lang} onChange={(e) => { mic.stop(); setLang(e.target.value); }}>
                <option value="en-IN">English (India)</option><option value="en-US">English (US)</option><option value="en-GB">English (UK)</option><option value="hi-IN">हिन्दी</option>
              </select></label>
            <button type="button" className="btn-secondary !py-1.5" onClick={() => { mic.stop(); const t = ++token.current; say(current.questionText, () => { if (token.current === t && handsFreeRef.current && !answer && current.questionType !== 'coding') mic.start(); }); }}>Replay question</button>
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
          <AnswerInput value={text} onChange={(v) => updateText(v, 'text')} micSupported={mic.supported} listening={mic.listening} interim={mic.interim} coding={current.questionType === 'coding'} onToggleMic={toggleMic} />
          <div className="flex flex-wrap justify-between gap-2">
            <button className="btn-secondary" onClick={() => submit(true)}>Skip question</button>
            <button className="btn-primary" disabled={!text.trim()} onClick={() => submit(false)}>{handsFree ? 'I’m done answering' : 'Submit answer'}</button>
          </div>
        </section>
      )}

      {answer && !busy && (
        <>
          <section className="panel">
            {answer.evaluation
              ? <FeedbackCard ev={answer.evaluation} skipped={answer.skipped} />
              : <p role="status" className="alert-info">Answer saved. Your scores and feedback for all questions will appear in your report when you finish.</p>}
          </section>
          <div className="flex flex-wrap justify-end gap-2">
            {!current.isFollowUp && !answer.skipped && interview.evaluationMode !== 'end' && <button className="btn-secondary" onClick={() => next(true)}>Ask a follow-up</button>}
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

