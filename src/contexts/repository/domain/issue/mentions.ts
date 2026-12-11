export function mentionedAccounts(body: string) {
  const candidates = new Set(
    Array.from(body.matchAll(/@\{([A-Za-z0-9_-]{1,128})\}/g), (match) => match[1]),
  )
  return [...candidates].slice(0, 20)
}
