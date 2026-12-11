/** @publicHttpRoute /api/repository/ */
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract as createContract } from '../../../../../contexts/repository/contracts/operations/repository/create-repository.contract.ts'
import { contract as listContract } from '../../../../../contexts/repository/contracts/operations/repository/list-repositories.contract.ts'
import {
  createRepository,
  listRepositoriesForActor,
} from '../../../../../bootstrap/operations/repository/repository/repositories.server.ts'

export function GET({ request }: { request: Request }) {
  return contractJsonEndpoint(request, listContract, (data) =>
    withPrincipal(request, data, listRepositoriesForActor),
  )
}

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, createContract, (data) =>
    withPrincipal(request, data, createRepository),
  )
}
