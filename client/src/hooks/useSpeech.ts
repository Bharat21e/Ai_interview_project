'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Speech-to-text with the Web Speech API (best in Chrome/Edge). Only text is kept, never audio.
 * While "wanted" it restarts itself, because browsers end recognition after short silences.
 */
export function useSpeechRecognition(onFinalText: (text: string) => void) {
  const recRef = useRef<any>(null);
  const callbackRef = useRef(onFinalText);
  callbackRef.current = onFinalText;
  const wantRef = useRef(false);
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    setSupported(true);
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          const t = e.results[i][0].transcript.trim();
          if (t) callbackRef.current(t);
        }
      }
    };
    rec.onend = () => {
      if (wantRef.current) { setTimeout(() => { try { rec.start(); } catch { /* already running */ } }, 250); return; }
      setListening(false);
    };
    rec.onerror = (e: any) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        wantRef.current = false;
        setListening(false);
        setError('Microphone access is blocked. Allow the microphone in your browser, then try again.');
      }
    };
    recRef.current = rec;
    return () => { wantRef.current = false; rec.abort(); };
  }, []);

  const start = useCallback(() => {
    setError('');
    wantRef.current = true;
    try { recRef.current?.start(); } catch { /* already started */ }
    setListening(true);
  }, []);
  const stop = useCallback(() => {
    wantRef.current = false;
    try { recRef.current?.stop(); } catch { /* not running */ }
    setListening(false);
  }, []);

  return { supported, listening, error, start, stop };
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
