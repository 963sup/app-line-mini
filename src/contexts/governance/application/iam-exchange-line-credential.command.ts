import type { resolveLineBinding } from '../domain/iam-identity-line-binding.entity.ts'

/** 只為平台已驗證、已登記且仍有效的帳戶簽發既有 Session 使用的登入憑證。 */
export async function exchangeLineCredential(
  credential: string,
  ports: {
    verify: (credential: string) => Promise<{ subject: string } | null>
    tokenForRegisteredSubject: (subject: string) => Promise<string | undefined>
  },
) {
  const actor = await ports.verify(credential)
  if (!actor) return { status: 'unauthenticated' } as const
  const customToken = await ports.tokenForRegisteredSubject(actor.subject)
  if (!customToken) return { status: 'forbidden' } as const
  return { status: 'ok', customToken } as const
}

/** Only a verified and currently unbound subject with explicit referral intent can enroll.
 * Enrollment invalidates the previous binding snapshot. */
export async function exchangeLineLogin(
  credential: string,
  referral: string | undefined,
  ports: {
    verify: (value: string) => Promise<{ subject: string } | null>
    binding: (subject: string) => Promise<ReturnType<typeof resolveLineBinding>>
    enroll: (subject: string, referral: string) => Promise<unknown>
    token: (uid: string) => Promise<string | undefined>
  },
) {
  let canRegister = false
  const result = await exchangeLineCredential(credential, {
    verify: ports.verify,
    tokenForRegisteredSubject: async (subject) => {
      let binding = await ports.binding(subject)
      if (binding.state === 'unregistered') {
        if (!referral) {
          canRegister = true
          return
        }
        await ports.enroll(subject, referral)
        binding = await ports.binding(subject)
      }
      return binding.state === 'registered' ? ports.token(binding.uid) : undefined
    },
  })
  return result.status === 'forbidden' ? { ...result, canRegister } : result
}
