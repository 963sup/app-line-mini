import type { VisibilityChange } from '../../contracts/repository-visibility.schema.ts'
import type { AdditionalSite } from '../../domain/repository-location-address.vo.ts'

export type ResolveWriteOwner = (
  subject: string,
  organizationId?: string,
) => Promise<{ id: string; version?: number } | undefined>

/** Each write must confirm the observed Owner and optional governance versions atomically. */
export type RepositoryManagement = {
  actorAccess: (
    id: string,
    subject: string,
  ) => Promise<
    | {
        ownerId: string
        maintainRole: boolean
        archived: boolean
        ownerVersion: number | null
      }
    | undefined
  >
  rename: (
    ownerId: string,
    id: string,
    name: string,
    ownerVersion?: number,
    expectedVersion?: number,
  ) => Promise<boolean>
  remove: (
    ownerId: string,
    id: string,
    ownerVersion?: number,
    expectedVersion?: number,
  ) => Promise<boolean>
  setArchived: (
    ownerId: string,
    id: string,
    archived: boolean,
    ownerVersion?: number,
    expectedVersion?: number,
  ) => Promise<boolean>
  setAddress: (
    ownerId: string,
    id: string,
    address: string | null,
    ownerVersion: number | undefined,
    actor: string,
    radius: number | null,
    center: string | null,
    expectedVersion?: number,
    additionalSites?: Array<AdditionalSite>,
  ) => Promise<boolean>
  setDescription: (
    ownerId: string,
    id: string,
    description: string | null,
    ownerVersion: number | undefined,
    actor: string,
    expectedVersion?: number,
  ) => Promise<boolean>
}

export type SetVisibility = (
  change: VisibilityChange,
  ownerVersion: number | null,
) => Promise<boolean>
