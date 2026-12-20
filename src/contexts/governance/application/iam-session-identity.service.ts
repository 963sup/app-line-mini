type VerifiedIdentity = { uid: string }
type ReadProfile = (
  uid: string,
) => Promise<{ exists: boolean; displayName?: string; interfaceLocale?: string }>

/** Credentials have already passed provider verification. Never reuse a prior profile read. */
export function sessionIdentity(readProfile: ReadProfile) {
  async function current(uid: string) {
    const profile = await readProfile(uid)
    return profile.exists ? profile : undefined
  }

  return {
    async principal(actor: VerifiedIdentity | null | undefined) {
      return actor && (await current(actor.uid)) ? actor.uid : undefined
    },
    async projection(actor: VerifiedIdentity | undefined) {
      if (!actor) return
      const profile = await current(actor.uid)
      if (typeof profile?.displayName !== 'string') return
      return {
        uid: actor.uid,
        displayName: profile.displayName,
        interfaceLocale: profile.interfaceLocale,
      }
    },
    async mayRevokeAll(session: VerifiedIdentity, token: VerifiedIdentity) {
      return session.uid === token.uid && (await current(session.uid)) !== undefined
    },
  }
}
