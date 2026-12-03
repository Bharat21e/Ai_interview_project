'use client';

interface Props {
  value: string;
  onChange: (v: string) => void;
  micSupported: boolean;
  listening: boolean;
  interim?: string;
  coding?: boolean;
  onToggleMic: () => void;
  disabled?: boolean;
}

/** Controlled input: the interview room owns the single microphone so hands-free mode and the button never fight. */
export default function AnswerInput({ value, onChange, micSupported, listening, interim = '', coding = false, onToggleMic, disabled }: Props) {
  return (
    <div>
      <label htmlFor="answer" className="label">{coding ? 'Your code' : 'Your answer'} {listening && <span className="chip-warn ml-2">Listening…</span>}</label>
      <textarea id="answer" spellCheck={!coding} className={coding ? 'input min-h-[260px] font-mono text-[13px] leading-relaxed' : 'input min-h-[140px]'} maxLength={5000} disabled={disabled}
        placeholder={coding ? 'Write or paste your code here…' : 'Speak your answer, or type it here…'} value={value} onChange={(e) => onChange(e.target.value)} />
      {listening && <p aria-live="polite" className="mt-2 rounded-lg bg-sun-100 px-3 py-2 text-sm text-slate-800">{interim ? <>Hearing: <b>{interim}</b></> : 'Listening… start speaking (speak clearly, close to the microphone).'}</p>}
      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
        {coding ? <span>Coding question: type or paste your code. Dictation is turned off for code.</span> : micSupported ? (
          <button type="button" className={listening ? 'btn-danger !py-1.5' : 'btn-secondary !py-1.5'} disabled={disabled}
            onClick={onToggleMic} aria-pressed={listening}>
            {listening ? 'Stop microphone' : 'Use microphone'}
          </button>
        ) : <span>Voice input isn’t supported in this browser. Use Chrome or Edge, or just type.</span>}
        <span>{value.length}/5000</span>
      </div>
    </div>
  );}