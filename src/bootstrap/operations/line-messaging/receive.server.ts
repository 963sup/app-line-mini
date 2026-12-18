import { createLineReceiver } from '../../../adapters/in/line/receive.server.ts'
import { selectEvents } from '../../../infrastructure/integrations/line/messaging/events/events.ts'
import { signedBody } from '../../../infrastructure/integrations/line/messaging/webhook/signed-body.server.ts'

/** Bind the platform verifier and job selector once for both the route and protocol tests. */
export const receive = createLineReceiver(signedBody, selectEvents)
