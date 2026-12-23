export function privateJson(body: object, status = 200) {
  if (status === 204 || status === 205)
    return new Response(null, { status, headers: { 'cache-control': 'private, no-store' } })
  return Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } })
}
