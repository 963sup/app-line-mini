export function freshPrivateEvent(
  owner: string,
  subject: string,
  at: number,
  last: number,
  seen: boolean,
  now: number,
) {
  return owner === subject && !seen && at >= last && at > now - 300000 && at <= now + 30000
}
