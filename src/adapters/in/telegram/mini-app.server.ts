type Proof = { botId: string; userId: string; authenticatedAt: number }
/** Read-only identity proof. Do not mint credentials or persist the signed payload. */
export async function receiveMiniAppIdentity(
  request: Request,
  ports: {
    read: (request: Request, limit: number) => Promise<Uint8Array | null>
    verify: ((raw: string) => Proof | undefined) | undefined
    linked?: (bot: string, chat: string) => Promise<boolean>
  },
) {
  const headers = { 'Cache-Control': 'no-store' }
  const reject = (status: number) => new Response(null, { status, headers })
  if (!ports.verify) return reject(503)
  if (request.method !== 'POST') return reject(405)
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'text/plain')
    return reject(415)
  let raw: string
  try {
    const bytes = await ports.read(request, 16384)
    if (!bytes || bytes.length > 16384) return reject(413)
    raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return reject(400)
  }
  const proof = ports.verify(raw)
  if (proof && ports.linked && request.headers.get('X-Telegram-Link-Status') === '1')
    return Response.json({ linked: await ports.linked(proof.botId, proof.userId) }, { headers })
  return proof ? Response.json(proof, { headers }) : reject(401)
}
