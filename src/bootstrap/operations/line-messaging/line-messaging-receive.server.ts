import { createLineReceiver } from '../../../contexts/communication/adapters/inbound/line/line-receive.server.ts'
import { selectEvents } from '../../../infrastructure/integrations/line/messaging/events/line-events.protocol.ts'
import { signedBody } from '../../../infrastructure/integrations/line/messaging/webhook/line-signed-body.server.ts'

/** Bind the platform verifier and job selector once for both the route and protocol tests. */
export const receive = createLineReceiver(signedBody, selectEvents)
