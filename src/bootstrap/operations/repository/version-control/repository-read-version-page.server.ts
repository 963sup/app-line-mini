import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import {
  readPullPage,
  readRevisionPage,
  selectPullPage,
  visibleForkPage,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import {
  listAddressesForActor,
  publicUsernamesForActor,
} from '../../account/account-public.server.ts'
import { readAddressForActor } from '../repository/repository-read-address.server.ts'
import { publicationsForActor } from '../repository/repository-publications.server.ts'

export function pullFactsForActor(
  actor: Principal,
  scope: Parameters<typeof readPullPage>[1],
  rows: Parameters<typeof readPullPage>[2],
) {
  return readPullPage(actor, scope, rows, {
    names: publicUsernamesForActor,
    addresses: listAddressesForActor,
    detail: readAddressForActor,
  })
}
export function revisionFactsForActor(
  actor: Principal,
  scope: Parameters<typeof readRevisionPage>[1],
  rows: Parameters<typeof readRevisionPage>[2],
) {
  return readRevisionPage(actor, scope, rows, publicUsernamesForActor, publicationsForActor)
}
export function forkPageForActor(
  actor: Principal,
  rows: Parameters<typeof visibleForkPage>[1],
  input: Parameters<typeof visibleForkPage>[2],
) {
  return visibleForkPage(actor, rows, input, listAddressesForActor)
}
export function selectedPulls(
  rows: Parameters<typeof selectPullPage>[0],
  input: Parameters<typeof selectPullPage>[1],
) {
  return selectPullPage(rows, input, Date.now())
}
