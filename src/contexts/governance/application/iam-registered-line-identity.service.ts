import { sessionIdentity } from './iam-session-identity.service.ts'
import type { resolveLineBinding } from '../domain/iam-identity-line-binding.entity.ts'

/** 登入與群組指令共用有效帳戶判定。只有仍具個人檔案且啟用的綁定可交換登入憑證。 */
export function registeredLineIdentity(ports: {
  binding: (channelId: string, subject: string) => Promise<ReturnType<typeof resolveLineBinding>>
  profile: (uid: string) => Promise<{ exists: boolean }>
  enabled: (uid: string) => Promise<boolean>
  customToken: (uid: string) => Promise<string>
  verifyIdToken: (token: string) => Promise<{ uid: string } | null | undefined>
}) {
  const identityPolicy = sessionIdentity(ports.profile)
  async function eligible(uid: string) {
    const [current, enabled] = await Promise.all([
      identityPolicy.principal({ uid }),
      ports.enabled(uid),
    ])
    return current !== undefined && enabled
  }
  async function tokenForBoundUid(uid: string) {
    return (await eligible(uid)) ? ports.customToken(uid) : undefined
  }
  async function uidForRegisteredLineUser(channelId: string, subject: string) {
    const identity = await ports.binding(channelId, subject)
    if (identity.state !== 'registered') return undefined
    const { uid } = identity
    return (await eligible(uid)) ? uid : undefined
  }
  return {
    uidForRegisteredLineUser,
    tokenForBoundUid,
    async tokenForRegisteredLineUser(channelId: string, subject: string) {
      const uid = await uidForRegisteredLineUser(channelId, subject)
      return uid ? ports.customToken(uid) : undefined
    },
    async verifiedFirebaseUid(idToken: string) {
      if (!idToken || idToken.length > 8192) return undefined
      return identityPolicy.principal(await ports.verifyIdToken(idToken))
    },
  }
}
