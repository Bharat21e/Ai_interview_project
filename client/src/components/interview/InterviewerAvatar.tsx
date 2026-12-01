'use client';

/** Animated AI interviewer "video tile". The voice is the browser's speech synthesis; the mouth moves while it speaks. */
export default function InterviewerAvatar({ speaking, listening = false, name = 'Alex' }: { speaking: boolean; listening?: boolean; name?: string }) {
  return (
    <div className={`relative aspect-video overflow-hidden rounded-xl bg-gradient-to-b from-[#0f2f3a] to-[#0b1f2a] ${speaking ? 'tile-speaking' : ''}`}>
      <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
        <rect width="320" height="180" fill="none" />
        {/* shoulders + shirt */}
        <path d="M60 180 C60 140 105 128 160 128 C215 128 260 140 260 180 Z" fill="#2bb3bf" />
        <path d="M140 128 L160 150 L180 128 Z" fill="#f1f5f9" />
        {/* neck */}
        <rect x="145" y="108" width="30" height="24" rx="8" fill="#e0a982" />
        {/* hair back, head, hair top */}
        <ellipse cx="160" cy="76" rx="46" ry="48" fill="#2a1d17" />
        <ellipse cx="160" cy="82" rx="38" ry="42" fill="#f0bd96" />
        <path d="M120 70 C122 40 198 38 200 70 C188 56 138 54 120 70 Z" fill="#2a1d17" />
        {/* eyes */}
        <ellipse className="eye" cx="144" cy="82" rx="4.5" ry="5.5" fill="#1b1b1b" />
        <ellipse className="eye" cx="176" cy="82" rx="4.5" ry="5.5" fill="#1b1b1b" />
        <path d="M136 72 Q144 68 152 72 M168 72 Q176 68 184 72" stroke="#2a1d17" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        {/* nose + mouth */}
        <path d="M160 88 Q157 99 162 100" stroke="#c98f69" strokeWidth="2" fill="none" strokeLinecap="round" />
        <ellipse className={`mouth ${speaking ? 'mouth-talk' : ''}`} cx="160" cy="111" rx="10" ry="6" fill="#7a2e3a" />
      </svg>
      <div className="absolute bottom-2 left-2 flex items-center gap-2 rounded-md bg-black/55 px-2 py-1 text-xs font-medium text-white">
        <span className={`h-2 w-2 rounded-full ${speaking ? 'bg-emerald-400' : listening ? 'bg-amber-400' : 'bg-slate-400'}`} />
        {name} · AI interviewer{speaking ? ' · speaking' : listening ? ' · listening to you' : ''}
      </div>
    </div>
  );
}
