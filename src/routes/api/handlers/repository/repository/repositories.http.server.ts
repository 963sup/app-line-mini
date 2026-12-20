/** @publicHttpRoute /api/repository/ */
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { createRepositoryContract } from '../../../../../contexts/collaboration/contracts/repository-create-repository.contract.ts'
import { listRepositoriesContract } from '../../../../../contexts/collaboration/contracts/repository-list-repositories.contract.ts'
import {
  createRepository,
  listRepositoriesForActor,
} from '../../../../../bootstrap/operations/repository/repository-public.server.ts'

export function GET({ request }: { request: Request }) {
  return contractJsonEndpoint(request, listRepositoriesContract, (data) =>
    withPrincipal(request, data, listRepositoriesForActor),
  )
}

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, createRepositoryContract, (data) =>
    withPrincipal(request, data, createRepository),
  )
}
