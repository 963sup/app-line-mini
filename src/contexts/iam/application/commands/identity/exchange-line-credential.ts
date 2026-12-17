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
