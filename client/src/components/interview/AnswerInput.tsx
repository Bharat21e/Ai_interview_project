'use client';

interface Props {
  value: string;
  onChange: (v: string) => void;
  micSupported: boolean;
  listening: boolean;
  onToggleMic: () => void;
  disabled?: boolean;
}

/** Controlled input: the interview room owns the single microphone so hands-free mode and the button never fight. */
export default function AnswerInput({ value, onChange, micSupported, listening, onToggleMic, disabled }: Props) {
  return (
    <div>
      <label htmlFor="answer" className="label">Your answer {listening && <span className="chip-warn ml-2">Listening…</span>}</label>
      <textarea id="answer" className="input min-h-[140px]" maxLength={5000} disabled={disabled}
        placeholder="Speak your answer, or type it here…" value={value} onChange={(e) => onChange(e.target.value)} />
      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
        {micSupported ? (
          <button type="button" className={listening ? 'btn-danger !py-1.5' : 'btn-secondary !py-1.5'} disabled={disabled}
            onClick={onToggleMic} aria-pressed={listening}>
            {listening ? 'Stop microphone' : 'Use microphone'}
          </button>
        ) : <span>Voice input isn’t supported in this browser. Use Chrome or Edge, or just type.</span>}
        <span>{value.length}/5000</span>
      </div>
    </div>
  );
}
