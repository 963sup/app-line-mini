/** @publicHttpRoute /api/knowledge/entries */
import { withPrincipal } from '../../../../../../bootstrap/bootstrap-public.server.ts'
import { performKnowledgeEntry } from '../../../../../../bootstrap/operations/content/content-public.server.ts'
import { knowledgeEntryContract } from '../../../../../../contexts/operations/contracts/resource-knowledge-entry-knowledge-entry.contract.ts'
import { contractJsonEndpoint } from '../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, knowledgeEntryContract, (input) =>
    withPrincipal(request, input, performKnowledgeEntry),
  )
}
