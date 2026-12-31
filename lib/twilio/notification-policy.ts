export function validTemplate(sid?: string) {
  return !!sid && /^HX[0-9a-f]{32}$/i.test(sid)
}

export function canRetry(row: { status: string; attempts: number }) {
  return row.attempts < 3 && /^(Pending$|Not configured:|failed\b|undelivered\b)/i.test(row.status)
}
