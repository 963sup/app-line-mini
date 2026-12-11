/** @publicHttpRoute /api/knowledge/entries */
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { performKnowledgeEntry } from '../../../../bootstrap/operations/knowledge/knowledge-entry.server.ts'
import { contract } from '../../../../contexts/knowledge/contracts/operations/knowledge-entry/knowledge-entry.contract.ts'
import { contractJsonEndpoint } from '../../../../infrastructure/http/response/json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (input) =>
    withPrincipal(request, input, performKnowledgeEntry),
  )
}
