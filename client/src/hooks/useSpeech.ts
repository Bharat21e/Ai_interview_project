'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Speech-to-text with the Web Speech API (best in Chrome/Edge, needs internet). Only text is kept, never audio.
 * While "wanted" it restarts itself, because browsers end recognition after short silences.
 * `interim` is the live text while you are still speaking.
 */
export function useSpeechRecognition(
  onFinalText: (text: string) => void,
  opts: { lang?: string; onActivity?: () => void } = {},
) {
  const recRef = useRef<any>(null);
  const callbackRef = useRef(onFinalText);
  callbackRef.current = onFinalText;
  const langRef = useRef(opts.lang ?? 'en-IN');
  langRef.current = opts.lang ?? 'en-IN';
  const activityRef = useRef(opts.onActivity);
  activityRef.current = opts.onActivity;
  const wantRef = useRef(false);
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    setSupported(true);
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = langRef.current;
    rec.onresult = (e: any) => {
      activityRef.current?.(); // you are speaking: tell the room not to treat this as a pause
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) { const t = r[0].transcript.trim(); if (t) callbackRef.current(t); }
        else live += r[0].transcript;
      }
      setInterim(live);
    };
    rec.onend = () => {
      setInterim('');
      if (wantRef.current) { setTimeout(() => { try { rec.start(); } catch { /* already running */ } }, 250); return; }
      setListening(false);
    };
    rec.onerror = (e: any) => {
      const fail = (msg: string) => { wantRef.current = false; setListening(false); setError(msg); };
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') fail('Microphone is blocked. Click the lock icon in the address bar, allow Microphone, then refresh.');
      else if (e.error === 'audio-capture') fail('No microphone found. Connect a microphone and choose it in Windows sound settings.');
      else if (e.error === 'network') fail('Voice recognition needs internet (Chrome sends your speech to Google). Check your connection.');
      else if (e.error === 'language-not-supported') fail('This voice language is not supported in your browser. Pick another language.');
      // "no-speech" and "aborted" are normal: ignore
    };
    recRef.current = rec;
    return () => { wantRef.current = false; rec.abort(); };
  }, []);

  const start = useCallback(() => {
    setError('');
    wantRef.current = true;
    try { if (recRef.current) recRef.current.lang = langRef.current; recRef.current?.start(); } catch { /* already started */ }
    setListening(true);
  }, []);
  const stop = useCallback(() => {
    wantRef.current = false;
    try { recRef.current?.stop(); } catch { /* not running */ }
    setListening(false);
    setInterim('');
  }, []);

  return { supported, listening, interim, error, start, stop };
}

/** The AI interviewer's voice (speech synthesis). Callbacks let the avatar animate and the app continue when it finishes. */
export function speak(text: string, cb: { onStart?: () => void; onEnd?: () => void } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) { cb.onEnd?.(); return; }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.97;
  u.onstart = () => cb.onStart?.();
  u.onend = () => cb.onEnd?.();
  u.onerror = () => cb.onEnd?.();
  window.speechSynthesis.speak(u);
}
export const stopSpeaking = () => typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.cancel();