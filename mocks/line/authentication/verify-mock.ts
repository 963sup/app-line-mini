import { mockIdentities } from '../../config/mock-values.ts'

export const mockChannelId = 'local-login-channel'

export const mockVerifyEndpoint: typeof fetch = async (url, init) => {
  const request = new Request(url, init)
  const body = await request.formData()
  if (request.url !== 'https://api.line.me/oauth2/v2.1/verify' || request.method !== 'POST')
    return new Response(null, { status: 404 })
  const identity = mockIdentities.find(user => user.token === body.get('id_token'))
  if (!identity || body.get('client_id') !== mockChannelId)
    return Response.json({ error: 'invalid_request' }, { status: 400 })
  return Response.json({ sub: identity.subject, name: identity.name, exp: Math.floor(Date.now() / 1000) + 300,
    aud: mockChannelId, iss: 'https://access.line.me' })
}
