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
 * Token issuance rechecks the binding and account even after a successful registration. */
export async function exchangeLineLogin(
  credential: string,
  referral: string | undefined,
  ports: {
    verify: (value: string) => Promise<{ subject: string } | null>
    binding: (subject: string) => Promise<{ state: 'unregistered' | 'registered' | 'conflict' }>
    afterEnrollment?: (subject: string) => Promise<void>
    enroll: (subject: string, referral: string) => Promise<unknown>
    token: (subject: string) => Promise<string | undefined>
  },
) {
  let canRegister = false
  const result = await exchangeLineCredential(credential, {
    verify: ports.verify,
    tokenForRegisteredSubject: async (subject) => {
      const binding = await ports.binding(subject)
      canRegister = binding.state === 'unregistered'
      if (canRegister) {
        if (!referral) return
        await ports.enroll(subject, referral)
      }
      const token = await ports.token(subject)
      if (token && canRegister) await ports.afterEnrollment?.(subject)
      return token
    },
  })
  return result.status === 'forbidden' ? { ...result, canRegister } : result
}
