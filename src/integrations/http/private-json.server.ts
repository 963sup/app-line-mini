export function privateJson(body: object, status = 200) {
  return Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } })
}
