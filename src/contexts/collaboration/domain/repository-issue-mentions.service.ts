export function mentionedAccounts(body: string) {
  const candidates = new Set<string>()
  for (const [, id] of body.matchAll(/@\{([A-Za-z0-9_-]{1,128})\}/g)) {
    if (id) candidates.add(id)
    if (candidates.size === 20) break
  }
  return [...candidates]
}
