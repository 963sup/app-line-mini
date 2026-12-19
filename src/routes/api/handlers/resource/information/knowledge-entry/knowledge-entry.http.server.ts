/** @publicHttpRoute /api/knowledge/entries */
import { withPrincipal } from '../../../../../../bootstrap/index.server.ts'
import { performKnowledgeEntry } from '../../../../../../bootstrap/operations/content/index.server.ts'
import { knowledgeEntryContract } from '../../../../../../contexts/operations/resource/contracts/operations/knowledge-entry/knowledge-entry.contract.ts'
import { contractJsonEndpoint } from '../../../../../../infrastructure/http/response/json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, knowledgeEntryContract, (input) =>
    withPrincipal(request, input, performKnowledgeEntry),
  )
}
