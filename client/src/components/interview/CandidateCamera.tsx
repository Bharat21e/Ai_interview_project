'use client';
import { useEffect, useRef, useState } from 'react';

/** Optional self-view. The stream stays in the browser: nothing is recorded, uploaded or stored. */
export default function CandidateCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState('');

  const stop = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setOn(false); };

  async function start() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      setOn(true);
      requestAnimationFrame(() => { if (videoRef.current) videoRef.current.srcObject = stream; });
    } catch { setError('Camera is blocked or unavailable. Allow camera access in your browser to use this.'); }
  }

  useEffect(() => () => { streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  return (
    <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-800">
      {on ? (
        <video ref={videoRef} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" aria-label="Your camera preview" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-slate-300">
          <p>Practise eye contact with your camera on.</p>
          <p className="text-xs text-slate-400">Video stays on your device. It is never recorded or uploaded.</p>
          <button type="button" className="btn-secondary !py-1.5" onClick={start}>Turn on camera</button>
          {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        </div>
      )}
      <div className="absolute bottom-2 left-2 rounded-md bg-black/55 px-2 py-1 text-xs font-medium text-white">You</div>
      {on && <button type="button" onClick={stop} className="absolute right-2 top-2 rounded-md bg-black/60 px-2 py-1 text-xs font-medium text-white hover:bg-black/80">Turn off</button>}
    </div>
  );
}
