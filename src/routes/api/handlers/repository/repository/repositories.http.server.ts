/** @publicHttpRoute /api/repository/ */
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { createRepositoryContract } from '../../../../../contexts/collaboration/repository/contracts/operations/repository/create-repository.contract.ts'
import { listRepositoriesContract } from '../../../../../contexts/collaboration/repository/contracts/operations/repository/list-repositories.contract.ts'
import {
  createRepository,
  listRepositoriesForActor,
} from '../../../../../bootstrap/operations/repository/index.server.ts'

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
