import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
import {
  applyProjectEdit,
  commitProjectWrite,
  createDraftIssue,
  manageDraft,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type {
  DraftChange,
  DraftIntent,
  FieldAction,
  ItemArchiveIntent,
  ViewAction,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'

function projectEditSources() {
  const store = firestoreProjects(adminFirestore())
  return { store, sources: { read: store.read, access: readResourceOwnerAccess } }
}

/** Bind the editor to the field writer. Project checks the owner version at commit. */
export function manageFieldsForActor(
  { subject }: Principal,
  input: FieldAction & { subject: string },
) {
  const { store, sources } = projectEditSources()
  return applyProjectEdit(subject, input, sources, commitProjectWrite<FieldAction>, (owner) =>
    store.writeField(subject, owner),
  )
}

/** Bind view changes to the authorized Project owner. */
export function manageViewsForActor(
  { subject }: Principal,
  input: ViewAction & { subject: string },
) {
  const { store, sources } = projectEditSources()
  return applyProjectEdit(subject, input, sources, commitProjectWrite<ViewAction>, (owner) =>
    store.writeView(owner),
  )
}

/** Bind archive changes to the actor and the authorized owner. */
export function setItemArchivedForActor(
  { subject }: Principal,
  input: ItemArchiveIntent & { subject: string },
) {
  const { store, sources } = projectEditSources()
  return applyProjectEdit(subject, input, sources, commitProjectWrite<ItemArchiveIntent>, (owner) =>
    store.writeItemArchive(subject, owner),
  )
}

/** Use the existing draft writer for edits and deletions. */
export function manageDraftForActor(
  { subject }: Principal,
  input: DraftChange & { subject: string },
) {
  const { store, sources } = projectEditSources()
  return applyProjectEdit(subject, input, sources, manageDraft, (owner) => store.writeDraft(owner))
}

/** Preserve actor-bound draft creation receipts. */
export function createDraftIssueForActor(
  { subject }: Principal,
  input: DraftIntent & { subject: string },
) {
  const { store, sources } = projectEditSources()
  return applyProjectEdit(subject, input, sources, createDraftIssue, (owner) =>
    store.createDraft(subject, owner),
  )
}
