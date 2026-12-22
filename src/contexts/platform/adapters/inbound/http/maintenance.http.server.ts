import { serverEnv } from '../../../../../environments/environment-server.server.ts'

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

/** Load the maintenance composition only after scheduler authentication. */
export function GET({ request }: { request: Request }) {
  return receiveMaintenanceRequest(request, serverEnv('CRON_SECRET'), async () => {
    const { retryRepositoryEvents } =
      await import('../../../../../bootstrap/operations/repository-events/repository-events-retry-repository-events.server.ts')
    return retryRepositoryEvents()
  })
}
