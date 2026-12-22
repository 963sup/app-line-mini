function parseLineTokenExchangeInput(input: unknown): { idToken: string } {
  if (
    !input ||
    typeof input !== 'object' ||
    !('idToken' in input) ||
    typeof input.idToken !== 'string' ||
    !input.idToken.trim() ||
    input.idToken.length > 8192
  ) {
    throw new Error('需要有效的 ID token')
  }
  return { idToken: input.idToken }
}

export async function receiveLineLogin(
  request: Request,
  exchange: (
    token: string,
    referral?: string,
  ) => Promise<
    | { status: 'unauthenticated' }
    | { status: 'forbidden'; canRegister: boolean }
    | { status: 'ok'; customToken: string }
  >,
  registrationChat?: () => Promise<string | undefined>,
) {
  const headers = { 'cache-control': 'private, no-store' }
  if (request.method !== 'POST' || request.headers.get('origin') !== new URL(request.url).origin)
    return Response.json({ error: 'Invalid request origin or method' }, { status: 403, headers })
  let idToken: string
  let referral: string | undefined
  try {
    const input = await request.json()
    idToken = parseLineTokenExchangeInput(input).idToken
    if (input.registerWithReferral !== undefined) {
      if (
        typeof input.registerWithReferral !== 'string' ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(input.registerWithReferral)
      )
        return Response.json({ error: '無效的推薦連結' }, { status: 400, headers })
      referral = input.registerWithReferral
    }
  } catch {
    return Response.json({ error: 'Invalid token request' }, { status: 400, headers })
  }
  const started = performance.now()
  const result = await exchange(idToken, referral)
  const exchangeTime = 'line_exchange;dur=' + (performance.now() - started).toFixed(1)
  Object.assign(headers, { 'server-timing': exchangeTime })
  if (result.status === 'unauthenticated')
    return Response.json({ error: 'LINE ID token verification failed' }, { status: 401, headers })
  if (result.status === 'forbidden') {
    let basicId
    if (result.canRegister && !referral && registrationChat) {
      const chatStart = performance.now()
      basicId = await registrationChat()
      const metrics = exchangeTime + ', line_chat;dur=' + (performance.now() - chatStart).toFixed(1)
      Object.assign(headers, { 'server-timing': metrics })
      console.info('iam.timing', metrics)
    }
    return Response.json(
      {
        error: 'No active registered account',
        canRegister: result.canRegister,
        ...(basicId && { basicId }),
      },
      { status: 403, headers },
    )
  }
  return Response.json({ customToken: result.customToken }, { headers })
}

/** Exchange a same-origin MINI App request through the configured identity operations. */
export async function POST({ request }: { request: Request }) {
  const { exchangeLineToken, registrationChatId } =
    await import('../../../../../../../bootstrap/operations/line-identity/line-identity-line-firebase-token.server.ts')
  return receiveLineLogin(request, exchangeLineToken, registrationChatId)
}
