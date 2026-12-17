/** Authenticate the scheduler before provisioning any resource or starting a job. */
export async function receiveMaintenanceRequest(
  request: Request,
  secret: string | undefined,
  runSweep: () => Promise<number>,
) {
  const headers = { 'cache-control': 'no-store' }
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret)
    return new Response(null, { status: 401, headers })
  const failed = await runSweep()
  return Response.json({ failed }, { status: failed ? 503 : 200, headers })
}
