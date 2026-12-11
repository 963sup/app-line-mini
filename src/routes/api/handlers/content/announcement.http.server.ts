/** @publicHttpRoute /api/content/announcements */
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { performAnnouncement } from '../../../../bootstrap/operations/content/announcement.server.ts'
import { contract } from '../../../../contexts/content/contracts/operations/announcement/announcement.contract.ts'
import { contractJsonEndpoint } from '../../../../infrastructure/http/response/json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (input) =>
    withPrincipal(request, input, performAnnouncement),
  )
}
