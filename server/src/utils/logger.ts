type Level = 'info' | 'warn' | 'error';
// Keep logs useful but never include passwords, tokens or answer text.
export function log(level: Level, message: string, meta: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ t: new Date().toISOString(), level, message, ...meta });
  (level === 'error' ? console.error : console.log)(line);
}
