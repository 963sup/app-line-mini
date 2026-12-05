import { signedBody } from './signed-body.server.ts'
import { selectEvents, type Batch, type ChatEntry } from '../events/events.ts'

export async function receive(request: Request, secret: string, entries: readonly ChatEntry[], accept: (batch: Batch) => void | Promise<void>) {
  const body = await signedBody(request, secret)
  if (body.error) return new Response(null, { status: body.error })
  const batch = await selectEvents(body.value, entries)
  if (!batch) return new Response(null, { status: 400 })
  if (batch.jobs.length) await accept(batch)
  if (batch.ignored) console.info('LINE webhook ignored', batch.ignored)
  return new Response(null, { status: 200 })
}
