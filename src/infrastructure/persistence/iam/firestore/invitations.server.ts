import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { AccountOwnershipFacts } from '../../../../contexts/account/contracts/index.ts'
import {
  hasInvitationAuthority,
  invitationState,
  mayManageOwners,
} from '../../../../contexts/iam/contracts/persistence.ts'
import type {
  AccessInvitation,
  InvitationRepositories,
  InvitationTarget,
  InvitationTransaction,
} from '../../../../contexts/iam/contracts/persistence.ts'
import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  InvitationCommand,
  InvitationQuery,
} from '../../../../contexts/iam/contracts/index.ts'

type InvitationSources = {
  accountUserExists: (scope: TransactionScope, uid: string) => Promise<boolean>
  joinInvitedAccount: (
    scope: TransactionScope,
    ownerId: string,
    uid: string,
    version: number,
  ) => Promise<boolean>
  publishAccountAccessChange: (scope: TransactionScope, uid: string) => void
  readAccountOwnership: (
    ownerId: string,
    scope: TransactionScope,
  ) => Promise<AccountOwnershipFacts | undefined>
  affiliatedOrganizations: (scope: TransactionScope, id: string) => Promise<Array<string>>
}

/** Expose current invitation and transaction ports to the owning Application command. */
export function firestoreInvitations(
  sources: InvitationSources,
  db: Firestore,
  repositories: InvitationRepositories<TransactionScope>,
) {
  const {
    accountUserExists,
    joinInvitedAccount,
    publishAccountAccessChange,
    readAccountOwnership,
    affiliatedOrganizations,
  } = sources
  async function authority(scope: TransactionScope, subject: string, target: InvitationTarget) {
    if (target.repositoryId) {
      const result = await repositories.inspectInvitationRepository(
        scope,
        subject,
        target.ownerId,
        target.repositoryId,
      )
      if (
        result.status === 'ok' &&
        result.version !== undefined &&
        result.ownerGeneration !== undefined
      )
        return {
          ...(result.name !== undefined && { name: result.name }),
          version: result.version,
          generation: result.ownerGeneration,
          archived: result.archived === true,
        }
    } else if (/^(organization|enterprise):/.test(target.ownerId)) {
      const account = await readAccountOwnership(target.ownerId, scope)
      if (account && mayManageOwners(subject, account))
        return { version: account.version, generation: 0, archived: false }
    }
  }
  const invitations = db.collection('accessInvitations')
  function command<T>(
    subject: string,
    inputCommand: InvitationCommand,
    apply: (
      subject: string,
      command: InvitationCommand,
      current: AccessInvitation | undefined,
      now: number,
      ports: InvitationTransaction,
    ) => Promise<T>,
  ) {
    return runFirestoreTransaction(db, (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const now = Date.now()
        const key =
          inputCommand.action === 'send'
            ? stableTupleKey([
                inputCommand.target.ownerId,
                inputCommand.target.repositoryId ?? null,
                inputCommand.uid,
              ])
            : 'token' in inputCommand
              ? createHash('sha256')
                  .update('repository-invitation:' + inputCommand.token)
                  .digest('hex')
              : inputCommand.id
        const ref = invitations.doc(key)
        const current = (await tx.get(ref)).data() as AccessInvitation | undefined
        return apply(subject, inputCommand, current, now, {
          authority: (actor, target) => authority(scope, actor, target),
          userExists: (uid) => accountUserExists(scope, uid),
          usedAttempt: async (attempt) =>
            (await tx.get(ref.collection('attempts').doc(attempt))).exists,
          record(value, previous) {
            if (previous) tx.set(ref.collection('attempts').doc(previous.attempt), previous)
            tx.set(ref, value)
            publishAccountAccessChange(scope, value.ownerId)
            if (value.uid && value.reason !== 'recipient-unregistered')
              publishAccountAccessChange(scope, value.uid)
          },
          grant: async (invite, version) =>
            invite.repositoryId
              ? (
                  await repositories.acceptRepositoryInvitation(
                    scope,
                    invite.inviter,
                    invite.ownerId,
                    invite.repositoryId,
                    invite.uid,
                    version,
                    invite.role,
                  )
                ).status === 'ok'
              : joinInvitedAccount(scope, invite.ownerId, invite.uid, version),
        })
      }),
    )
  }
  function query(subject: string, inputQuery: InvitationQuery) {
    return runFirestoreTransaction(
      db,
      (tx) =>
        withFirestoreTransactionScope(db, tx, async (scope) => {
          const rows: Array<{
            id: string
            invitation: AccessInvitation
            canAccept: boolean
            targetName?: string
          }> = []
          const outsiders = new Map<
            string,
            Array<{ ownerId: string; repositoryId: string; canManage: boolean }>
          >()
          async function collect(field: 'uid' | 'ownerId', id: string, repositoryId?: string) {
            const docs = await tx.get(invitations.where(field, '==', id))
            for (const doc of docs.docs) {
              const invitation = doc.data() as AccessInvitation
              if (repositoryId && invitation.repositoryId !== repositoryId) continue
              const state = invitationState(invitation, Date.now())
              const currentAuthority =
                state === 'pending' && !invitation.viaLink && invitation.uid
                  ? await authority(scope, invitation.inviter, invitation)
                  : undefined
              const canAccept =
                hasInvitationAuthority(invitation, currentAuthority) &&
                (await accountUserExists(scope, invitation.uid))
              rows.push({
                canAccept,
                ...(canAccept && currentAuthority.name
                  ? { targetName: currentAuthority.name }
                  : {}),
                id: doc.id,
                invitation: { ...invitation, state },
              })
            }
          }
          if (inputQuery.view === 'inbox') await collect('uid', subject)
          else {
            const { target } = inputQuery
            if (!(await authority(scope, subject, target))) return { status: 'forbidden' } as const
            const ids = [target.ownerId]
            if (!target.repositoryId && target.ownerId.startsWith('enterprise:'))
              ids.push(...(await affiliatedOrganizations(scope, target.ownerId)))
            for (const ownerId of ids) {
              await collect('ownerId', ownerId, target.repositoryId)
              if (target.repositoryId || !ownerId.startsWith('organization:')) continue
              const org = await readAccountOwnership(ownerId, scope)
              if (!org) continue
              for (const repo of await repositories.repositoryDirectCollaborators(scope, ownerId)) {
                for (const uid of repo.collaborators) {
                  if (org.members.includes(uid)) continue
                  const currentSources = outsiders.get(uid) ?? []
                  currentSources.push({
                    ownerId,
                    repositoryId: repo.repositoryId,
                    canManage: mayManageOwners(subject, org),
                  })
                  outsiders.set(uid, currentSources)
                }
              }
            }
          }
          const outside = await Promise.all(
            [...outsiders].map(async ([uid, itemSources]) =>
              (await accountUserExists(scope, uid)) ? [{ uid, sources: itemSources }] : [],
            ),
          )
          return {
            status: 'ok',
            rows: rows.sort((a, b) => b.invitation.updatedAt - a.invitation.updatedAt),
            outside: outside.flat(),
          } as const
        }),
      { readOnly: true },
    )
  }
  return { command, query }
}
