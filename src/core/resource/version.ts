/** Only a real transition needs a representable successor. Each context owns its initial version and replay rules. */
export function canAdvanceVersion(version: number) {
  return Number.isSafeInteger(version) && version >= 0 && version < Number.MAX_SAFE_INTEGER
}

/** Compare adjacent versions within one source stream. Zero has no predecessor. */
export function isImmediateVersionSuccessor(current: number, previous: number) {
  return canAdvanceVersion(previous) && current === previous + 1
}
