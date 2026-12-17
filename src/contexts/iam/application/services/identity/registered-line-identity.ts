import type { resolveLineBinding } from '../../../domain/identity/line-binding.ts'

/** 登入與群組指令共用有效帳戶判定。只有仍具個人檔案且啟用的綁定可交換登入憑證。 */
export function registeredLineIdentity(ports: {
  binding: (channelId: string, subject: string) => Promise<ReturnType<typeof resolveLineBinding>>
  profile: (uid: string) => Promise<{ exists: boolean }>
  enabled: (uid: string) => Promise<boolean>
  customToken: (uid: string) => Promise<string>
  verifyIdToken: (token: string) => Promise<{ uid: string } | null | undefined>
}) {
  async function uidForRegisteredLineUser(channelId: string, subject: string) {
    const identity = await ports.binding(channelId, subject)
    if (identity.state !== 'registered') return undefined
    const { uid } = identity
    if (!(await ports.profile(uid)).exists) return undefined
    return (await ports.enabled(uid)) ? uid : undefined
  }
  return {
    uidForRegisteredLineUser,
    async tokenForRegisteredLineUser(channelId: string, subject: string) {
      const uid = await uidForRegisteredLineUser(channelId, subject)
      return uid ? ports.customToken(uid) : undefined
    },
    async verifiedFirebaseUid(idToken: string) {
      if (!idToken || idToken.length > 8192) return undefined
      const decoded = await ports.verifyIdToken(idToken)
      if (!decoded) return undefined
      return (await ports.profile(decoded.uid)).exists ? decoded.uid : undefined
    },
  }
}

/** Derive the current menu audience from verified account state. Never demote a disabled,
 * incomplete or conflicting identity to a guest on the strength of an absent principal. */
export async function lineMenuAudience(
  subject: string,
  channelId: string,
  binding: (channel: string, subject: string) => Promise<ReturnType<typeof resolveLineBinding>>,
  registered: (channel: string, subject: string) => Promise<string | undefined>,
) {
  const identity = await binding(channelId, subject)
  if (identity.state !== 'registered') return identity.state
  return (await registered(channelId, subject)) === identity.uid
    ? ('registered' as const)
    : ('conflict' as const)
}
