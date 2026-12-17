/** Only a real transition needs a representable successor. Each context owns its initial version and replay rules. */
export function canAdvanceVersion(version: number) {
  return Number.isSafeInteger(version) && version >= 0 && version < Number.MAX_SAFE_INTEGER
}
