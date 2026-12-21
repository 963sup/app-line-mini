import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
import {
  readResourceOwnerAccess,
  resolveResourceWriteOwner,
} from '../../iam/iam-resource-owner-access.server.ts'
import {
  createProject,
  listMyProjectsForActor as list,
  manageProjectForActor,
  readPublicProjectSummary as readSummary,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type {
  CreateProjectInput,
  Locator,
  ProjectChange,
  ProjectListSelection,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import { commitOwnerVisibility } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { VisibilityChange } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'

export function createProjectForActor({ subject }: Principal, input: CreateProjectInput) {
  return createProject(
    subject,
    input,
    resolveResourceWriteOwner,
    firestoreProjects(adminFirestore()).createForRequest,
  )
}

export function listMyProjectsForActor(
  { subject }: Principal,
  input: ProjectListSelection & { organizationId?: string; expectedSubject?: string },
) {
  return list(subject, input, readResourceOwnerAccess, firestoreProjects(adminFirestore()).list)
}

export function performProjectChange(actor: Principal, command: ProjectChange) {
  const { remove, rename, setClosed } = firestoreProjects(adminFirestore())
  return manageProjectForActor(actor.subject, command, resolveResourceWriteOwner, {
    remove,
    rename,
    setClosed,
  })
}

export function readPublicProjectSummary(input: Locator) {
  const store = firestoreProjects(adminFirestore())
  return readSummary(input, ({ ownerId, number }) =>
    store.findByOwnerAndNumber(ownerId, Number(number)),
  )
}

export function setProjectVisibilityForActor(actor: Principal, input: VisibilityChange) {
  return commitOwnerVisibility(
    actor.subject,
    input,
    resolveResourceWriteOwner,
    firestoreProjects(adminFirestore()).setVisibility,
  )
}
