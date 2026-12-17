import { canAdvanceVersion } from '../../../../core/resource/version.ts'
import type {
  NamedAccessCommand,
  RepositoryCreation,
  RepositoryMetadata,
  SetVisibility,
  Transfer,
  VersionState,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type { RepositoryAccessTarget } from '../../../../contexts/repository/contracts/index.ts'
import {
  queryDocuments,
  readSnapshots,
} from '../../../integrations/firebase-admin/firestore/query-documents.server.ts'
import { storeHistory } from './version-bodies.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type {
  AccountOwnershipFacts,
  RepositoryRole,
} from '../../../../contexts/iam/contracts/index.ts'
import {
  canReadPublicRepositorySummary,
  canReadRepository,
  effectiveRepositoryPermission,
  evaluateResourceOwnerAccess,
  isAccountMember,
  repositoryTeamIncarnations,
} from '../../../../contexts/iam/contracts/persistence.ts'
import { repositoryRoles } from '../../../../contexts/iam/contracts/index.ts'
import {
  canDiscardInitialVersionHistory,
  isUnbornVersionHistory,
  validRepositoryCreation,
} from '../../../../contexts/repository/contracts/persistence.ts'
import { FieldPath, FieldValue } from 'firebase-admin/firestore'
import type { Firestore, Query, Transaction } from 'firebase-admin/firestore'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'

export type RepositoryDocument = {
  ownerId: string
  name: string
  description?: string
  snapshotWorkflowEnabled?: boolean
  metadata?: RepositoryMetadata
  address?: string
  addressCenter?: string
  addressRadiusMeters?: number
  directRoles?: Array<{ uid: string; role: RepositoryRole }>
  directReaders?: Array<string>
  ownerGeneration?: number
  governanceVersion?: number
  accessVersion?: number
  nameKey: string
  archived: boolean
  visibility?: { visible: boolean; version: number }
  teamReads?: Array<{ id: string; incarnation: string; role?: RepositoryRole }>
}
export type RepositoryScope = RepositoryAccessTarget

/**
 * Cross-owner dependencies needed by Repository persistence. Composition supplies source-owned
 * operations, all with the caller's transaction scope; this adapter never opens another owner's collection.
 */
export type RepositoryCollaborators = {
  readAccountOwnership: (
    ownerId: string,
    scope?: TransactionScope,
  ) => Promise<AccountOwnershipFacts | undefined>
  readAccountsOwnership: (
    scope: TransactionScope,
    ids: ReadonlyArray<string>,
  ) => Promise<Map<string, AccountOwnershipFacts>>
  matchesResourceOwnerSnapshot: (
    scope: TransactionScope,
    ownerId: string,
    version?: number,
  ) => Promise<boolean>
  accountUserExists: (scope: TransactionScope, uid: string) => Promise<boolean>
  accountPublicProfileLabels: (
    scope: TransactionScope,
    ids: ReadonlyArray<string>,
  ) => Promise<Map<string, { displayName?: string; avatarUrl?: string }>>
  publishAccountAccessChange: (scope: TransactionScope, ownerId: string) => void
  repositoryWatchers: (scope: TransactionScope, repositoryId: string) => Promise<Array<string>>
  prepareRepositorySubscriptionRemoval: (
    scope: TransactionScope,
    repositoryId: string,
  ) => Promise<() => void>
  prepareProjectRepositoryUnlink: (
    scope: TransactionScope,
    repositoryId: string,
  ) => Promise<() => void>
  repositoryHasFinancialFacts: (scope: TransactionScope, repositoryId: string) => Promise<boolean>
  hasRepositoryFiles: (scope: TransactionScope, repositoryId: string) => Promise<boolean>
  hasRepositoryAnnouncements: (scope: TransactionScope, repositoryId: string) => Promise<boolean>
}

/** Owns Repository records and native transactions; other owners are reached only through injected operations. */
export function createFirestoreRepositories(db: Firestore, collaborators: RepositoryCollaborators) {
  const {
    readAccountOwnership,
    readAccountsOwnership,
    matchesResourceOwnerSnapshot,
    accountUserExists,
    accountPublicProfileLabels,
    publishAccountAccessChange,
    repositoryWatchers,
    prepareRepositorySubscriptionRemoval,
    prepareProjectRepositoryUnlink,
    repositoryHasFinancialFacts,
    hasRepositoryFiles,
    hasRepositoryAnnouncements,
  } = collaborators

  const repositories = db.collection('repositories')
  const names = db.collection('repositoryNames')
  const transfers = db.collection('repositoryTransfers')
  const creations = db.collection('repositoryCreationReceipts')

  function nameRef(ownerId: string, nameKey: string) {
    const key = stableTupleKey([ownerId, nameKey])
    return names.doc(key)
  }

  function matchesOwnerSnapshot(transaction: Transaction, ownerId: string, version?: number) {
    return withFirestoreTransactionScope(db, transaction, (scope) =>
      matchesResourceOwnerSnapshot(scope, ownerId, version),
    )
  }

  async function affectedAccessScopes(
    scope: TransactionScope,
    current: RepositoryDocument,
    destination?: string,
  ) {
    const owners = destination ? [current.ownerId, destination] : [current.ownerId]
    const accounts = await readAccountsOwnership(
      scope,
      owners.filter((owner) => owner.startsWith('organization:')),
    )
    return new Set([
      ...owners,
      ...[...accounts.values()].flatMap((account) => account.members),
      ...(current.directReaders ?? []),
      ...(current.directRoles ?? []).map((grant) => grant.uid),
    ])
  }

  async function read(id: string, transaction?: Transaction) {
    const ref = repositories.doc(id)
    return (transaction ? await transaction.get(ref) : await ref.get()).data() as
      | RepositoryDocument
      | undefined
  }

  async function authorization(
    transaction: Transaction,
    id: string,
    subject: string,
    current?: RepositoryDocument,
  ) {
    const repository = current ?? (await read(id, transaction))
    if (!repository) return
    const account = repository.ownerId.startsWith('organization:')
      ? await withFirestoreTransactionScope(db, transaction, (scope) =>
          readAccountOwnership(repository.ownerId, scope),
        )
      : undefined
    return {
      repository,
      account,
      access: {
        ownerId: repository.ownerId,
        ownerVersion: account?.version ?? null,
        ownerGeneration: repository.ownerGeneration ?? 0,
        archived: repository.archived === true,
        ...effectiveRepositoryPermission(repository, subject, account),
      },
    }
  }
  async function readable(id: string, subject: string, transaction: Transaction) {
    const result = await authorization(transaction, id, subject)
    return result?.access.canRead ? result.repository : undefined
  }
  async function directAccessDocuments(transaction: Transaction, subject: string) {
    const groups = await Promise.all([
      queryDocuments(transaction, repositories.where('directReaders', 'array-contains', subject)),
      queryDocuments(
        transaction,
        repositories.where(
          'directRoles',
          'array-contains-any',
          repositoryRoles.map((role) => ({ uid: subject, role })),
        ),
      ),
    ])
    return [
      ...new Map(groups.flatMap((docs) => docs.map((doc) => [doc.id, doc] as const))).values(),
    ]
  }
  async function listVisibleInTransaction(
    transaction: Transaction,
    ownerId: string,
    subject: string,
    teamId?: string,
    projection: 'summary' | 'directory' | 'activity' = 'summary',
    repositoryId?: string,
  ) {
    const account = ownerId.startsWith('organization:')
      ? await withFirestoreTransactionScope(db, transaction, (scope) =>
          readAccountOwnership(ownerId, scope),
        )
      : undefined
    const teams = teamId ? repositoryTeamIncarnations(ownerId, subject, account, teamId) : undefined
    if (teams?.size === 0) return []
    const documents = repositoryId
      ? (await transaction.get(repositories.where(FieldPath.documentId(), '==', repositoryId))).docs
      : ownerId === subject || isAccountMember(subject, account)
        ? await queryDocuments(transaction, repositories.where('ownerId', '==', ownerId))
        : await directAccessDocuments(transaction, subject)
    return documents
      .flatMap((doc) => {
        const repository = doc.data() as RepositoryDocument
        if (
          teams &&
          !repository.teamReads?.some(
            (grant) => grant.incarnation && teams.get(grant.id) === grant.incarnation,
          )
        )
          return []
        const permission = effectiveRepositoryPermission(repository, subject, account)
        return repository.ownerId === ownerId && (permission.canRead || permission.summaryOnly)
          ? [
              {
                id: doc.id,
                name: repository.name,
                // A cache discriminator for one authorized detail read, never a credential.
                ...(repositoryId &&
                  projection === 'directory' &&
                  permission.canRead && {
                    viewGeneration: stableTupleKey([
                      'repository.view',
                      subject,
                      ownerId,
                      doc.id,
                      account?.version ?? null,
                      repository.ownerGeneration ?? 0,
                      repository.accessVersion ?? 0,
                      permission.role ?? null,
                    ]),
                  }),
                ...(projection === 'directory' &&
                  !permission.owner &&
                  (permission.canWrite || permission.canManageAccess) && {
                    collaborationRole: permission.role,
                  }),
                ...(projection === 'directory' &&
                  repository.address && {
                    address: repository.address,
                    ...(permission.canRead &&
                      repository.addressCenter && { addressCenter: repository.addressCenter }),
                    ...(repository.addressRadiusMeters !== undefined && {
                      addressRadiusMeters: repository.addressRadiusMeters,
                    }),
                  }),
                ...(projection === 'directory' &&
                  repository.description && { description: repository.description }),
                ...(projection === 'activity' &&
                  permission.canRead && {
                    modifiedAt: doc.updateTime.toMillis(),
                  }),
                ...(permission.summaryOnly && {
                  summaryOnly: true as const,
                }),
                ...(projection === 'directory' &&
                  permission.maintainRole &&
                  repository.governanceVersion !== undefined && {
                    governanceVersion: repository.governanceVersion,
                  }),
                ...(repository.visibility && { visibility: repository.visibility }),
                ...(repository.archived && { archived: true as const }),
              },
            ]
          : []
      })
      .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
  }

  function change(
    ownerId: string,
    id: string,
    version: number | undefined,
    write: (transaction: Transaction, current: RepositoryDocument) => Promise<boolean>,
    expectedVersion?: number,
  ) {
    return runFirestoreTransaction(db, async (transaction) => {
      const current = await read(id, transaction)
      if (
        !current ||
        current.ownerId !== ownerId ||
        (expectedVersion !== undefined && expectedVersion !== (current.governanceVersion ?? 0)) ||
        !(await matchesOwnerSnapshot(transaction, ownerId, version))
      )
        return false
      return write(transaction, current)
    })
  }

  function namedAccessWith(tx: Transaction, subject: string, command: NamedAccessCommand) {
    return withFirestoreTransactionScope(db, tx, async (scope) => {
      const current = await read(command.repositoryId, tx)
      if (!current || current.ownerId !== command.ownerId) return { status: 'forbidden' } as const
      const facts = current.ownerId.startsWith('organization:')
        ? await readAccountOwnership(current.ownerId, scope)
        : undefined
      if (!effectiveRepositoryPermission(current, subject, facts).canManageAccess)
        return { status: 'forbidden' } as const
      if (command.action === 'inspect-people') {
        const stars = await tx.get(
          db
            .collection('repositoryStars')
            .where('repositoryId', '==', command.repositoryId)
            .select('subject'),
        )
        const watchers = await repositoryWatchers(scope, command.repositoryId)
        return {
          status: 'ok',
          watchers: watchers.filter(
            (uid) => effectiveRepositoryPermission(current, uid, facts).canRead,
          ),
          stargazers: stars.docs.map((doc) => String(doc.get('subject'))).sort(),
        } as const
      }
      const directReaders = current.directReaders ?? []
      const version = current.accessVersion ?? 0
      if (command.action === 'inspect-direct') {
        const candidates = new Set([
          ...(current.directRoles ?? []).map((grant) => grant.uid),
          ...(facts?.members ?? [current.ownerId]),
        ])
        const effectiveAccess = [...candidates].sort().flatMap((uid) => {
          const { role, sources, outsideCollaborator } = effectiveRepositoryPermission(
            current,
            uid,
            facts,
          )
          return role ? [{ uid, role, sources, outsideCollaborator }] : []
        })
        const currentCollaborators = effectiveAccess.map((entry) => entry.uid)
        const profiles = await accountPublicProfileLabels(scope, currentCollaborators)
        return {
          status: 'ok',
          name: current.name,
          ownerGeneration: current.ownerGeneration ?? 0,
          archived: current.archived,
          version,
          directReaders,
          directRoles: current.directRoles ?? [],
          collaborators: currentCollaborators,
          effectiveAccess: effectiveAccess.map((entry) => ({
            ...entry,
            ...profiles.get(entry.uid),
          })),
          outsideCollaborators: effectiveAccess
            .filter((entry) => entry.outsideCollaborator)
            .map((entry) => entry.uid),
          alsoHasAccess: directReaders.filter((uid) => currentCollaborators.includes(uid)),
          owners: effectiveAccess
            .filter((entry) => entry.sources.some((source) => source.source === 'owner'))
            .map((entry) => entry.uid),
          basePermission: facts ? (facts.repositoryBasePermission ?? 'read') : null,
          teams: (facts?.teams ?? []).flatMap((team) => {
            const grant = current.teamReads?.find(
              (entry) =>
                entry.id === team.id && entry.incarnation === (team.incarnation ?? team.id),
            )
            return grant ? [{ id: team.id, name: team.name, role: grant.role ?? 'read' }] : []
          }),
        } as const
      }
      if (command.action === 'set-role') {
        if (command.version !== version || (current.archived && command.role !== null))
          return { status: 'conflict' } as const
        if (
          command.uid === current.ownerId ||
          (command.role !== null &&
            ((!facts && command.role !== 'write') ||
              !(await accountUserExists(scope, command.uid))))
        )
          return { status: 'invalid' } as const
        const prior = current.directRoles ?? []
        if ((prior.find((g) => g.uid === command.uid)?.role ?? null) !== command.role) {
          if (!canAdvanceVersion(version)) return { status: 'conflict' } as const
          const next = prior.filter((g) => g.uid !== command.uid)
          if (command.role) next.push({ uid: command.uid, role: command.role })
          tx.update(repositories.doc(command.repositoryId), {
            directRoles: next,
            accessVersion: version + 1,
          })
          publishAccountAccessChange(scope, command.uid)
          publishAccountAccessChange(scope, command.ownerId)
        }
        return { status: 'ok' } as const
      }
      if (version !== command.version || (current.archived && command.action === 'grant-direct'))
        return { status: 'conflict' } as const
      if (
        command.action === 'grant-direct' &&
        (command.uid === current.ownerId || !(await accountUserExists(scope, command.uid)))
      )
        return { status: 'invalid' } as const
      const grant = command.action === 'grant-direct'
      if (directReaders.includes(command.uid) !== grant) {
        if (!canAdvanceVersion(version)) return { status: 'conflict' } as const
        tx.update(repositories.doc(command.repositoryId), {
          directReaders: grant
            ? [...directReaders, command.uid]
            : directReaders.filter((uid) => uid !== command.uid),
          accessVersion: version + 1,
        })
        publishAccountAccessChange(scope, command.uid)
        publishAccountAccessChange(scope, command.ownerId)
      }
      return { status: 'ok' } as const
    })
  }

  return {
    read,
    async prepareDirectAccessRemoval(scope: TransactionScope, subject: string) {
      const documents = await directAccessDocuments(
        firestoreTransaction(scope).transaction,
        subject,
      )
      if (documents.some((doc) => !canAdvanceVersion(doc.get('accessVersion') ?? 0))) return
      return () => {
        const { transaction: tx } = firestoreTransaction(scope)
        for (const doc of documents) {
          const record = doc.data() as RepositoryDocument
          tx.update(doc.ref, {
            directReaders: FieldValue.arrayRemove(subject),
            directRoles: (record.directRoles ?? []).filter((grant) => grant.uid !== subject),
            accessVersion: (record.accessVersion ?? 0) + 1,
          })
          publishAccountAccessChange(scope, record.ownerId)
        }
      }
    },
    async publicSummarySource(id: string, scope?: TransactionScope) {
      const record = await read(id, scope && firestoreTransaction(scope).transaction)
      if (record)
        return {
          name: record.name,
          ownerId: record.ownerId,
          ownerGeneration: record.ownerGeneration ?? 0,
          publicSummary: canReadPublicRepositorySummary(record),
        }
    },
    async actorAccess(id: string, subject: string, ownerId?: string) {
      return runFirestoreTransaction(
        db,
        async (tx) => {
          const current = await authorization(tx, id, subject)
          const access = current?.access
          if (!current || !access?.canRead || (ownerId !== undefined && access.ownerId !== ownerId))
            return undefined
          return {
            ...access,
            canManage: access.writeRole,
          }
        },
        { readOnly: true },
      )
    },
    readable,
    async readableScope(tx: Transaction, id: string, subject: string) {
      const result = await authorization(tx, id, subject)
      if (!result?.access.canRead) return
      const { repository, access, account } = result
      return {
        repository,
        canWrite: access.canWrite,
        ownerAccess: evaluateResourceOwnerAccess(subject, repository.ownerId, account),
      }
    },
    /** Pin affiliation from the same authorization read without broadening general permission results. */
    async activityPermission(tx: Transaction, id: string, subject: string) {
      const result = await authorization(tx, id, subject)
      if (!result) return
      return {
        ...result.access,
        ...(result.account?.enterpriseId && {
          affiliation: {
            enterpriseId: result.account.enterpriseId,
            affiliationVersion: result.account.enterpriseAffiliationVersion ?? 0,
          },
        }),
      }
    },
    async permission(tx: Transaction, id: string, subject: string) {
      return (await authorization(tx, id, subject))?.access
    },
    async readableMany(ids: ReadonlyArray<string>, subject: string, transaction: Transaction) {
      const result = new Map<string, RepositoryDocument>()
      if (!ids.length) return result
      const snapshots = await transaction.getAll(...ids.map((id) => repositories.doc(id)))
      const rows = snapshots.flatMap((doc) =>
        doc.exists ? [{ id: doc.id, repo: doc.data() as RepositoryDocument }] : [],
      )
      const owners = [
        ...new Set(rows.map((r) => r.repo.ownerId).filter((id) => id.startsWith('organization:'))),
      ]
      const accounts = await withFirestoreTransactionScope(db, transaction, (scope) =>
        readAccountsOwnership(scope, owners),
      )
      for (const { id, repo } of rows)
        if (canReadRepository(repo, subject, accounts.get(repo.ownerId))) result.set(id, repo)
      return result
    },
    async scope(
      transaction: Transaction,
      input: RepositoryScope,
      required: 'read' | 'triage' | 'write' | 'maintain' = 'write',
    ) {
      const result = await authorization(transaction, input.repositoryId, input.subject)
      if (
        !result ||
        result.access.ownerId !== input.ownerId ||
        (input.ownerVersion !== null && result.access.ownerVersion !== input.ownerVersion) ||
        (input.ownerGeneration !== undefined &&
          (result.repository.ownerGeneration ?? 0) !== input.ownerGeneration)
      )
        return undefined
      if (
        required === 'maintain'
          ? !result.access.canMaintain
          : required === 'write'
            ? !result.access.writeRole
            : required === 'triage'
              ? !result.access.canTriage
              : !result.access.canRead
      )
        return undefined
      return result.repository
    },
    async readableOwner(id: string, subject: string, expectedOwnerId?: string) {
      return runFirestoreTransaction(
        db,
        async (transaction) => {
          const ownerId = (await readable(id, subject, transaction))?.ownerId
          return expectedOwnerId === undefined || expectedOwnerId === ownerId ? ownerId : undefined
        },
        { readOnly: true },
      )
    },
    /** Authorize both endpoints at one read timestamp, returning only location facts. */
    readSites(subject: string, ids: Array<string>) {
      return runFirestoreTransaction(
        db,
        async (tx) => {
          const sites = new Map<
            string,
            { ownerId: string; address?: string; addressCenter?: string }
          >()
          for (const id of ids) {
            const repo = await readable(id, subject, tx)
            if (repo)
              sites.set(id, {
                ownerId: repo.ownerId,
                ...(repo.address !== undefined && { address: repo.address }),
                ...(repo.addressCenter !== undefined && { addressCenter: repo.addressCenter }),
              })
          }
          return sites
        },
        { readOnly: true },
      )
    },
    listVisibleInTransaction,
    list(ownerId: string, subject: string, teamId?: string, repositoryId?: string) {
      return runFirestoreTransaction(
        db,
        (transaction) =>
          listVisibleInTransaction(
            transaction,
            ownerId,
            subject,
            teamId,
            'directory',
            repositoryId,
          ),
        { readOnly: true },
      )
    },
    /** The public catalog exposes the same fields as a public repository summary. */
    async publicSummaryPage(after: string | undefined, limit: number) {
      const source = repositories
        .where('visibility.visible', '==', true)
        .orderBy(FieldPath.documentId())
        .select('ownerId', 'name')
        .limit(limit)
      const page = await (after === undefined ? source : source.startAfter(after)).get()
      return page.docs.map((doc) => ({
        id: doc.id,
        ownerId: doc.get('ownerId') as string,
        name: doc.get('name') as string,
      }))
    },
    /** Merge the first page of each current grant so hidden rows never advance the cursor. */
    summaryPage(
      ownerId: string,
      subject: string,
      { after, inclusive, limit }: { after?: string; inclusive?: boolean; limit: number },
    ) {
      return runFirestoreTransaction(
        db,
        async (transaction, scope) => {
          const account = ownerId.startsWith('organization:')
            ? await readAccountOwnership(ownerId, scope)
            : undefined
          const ordered = repositories
            .where('ownerId', '==', ownerId)
            .orderBy(FieldPath.documentId())
            .limit(limit)
          const withCursor = (query: Query) =>
            after === undefined ? query : inclusive ? query.startAt(after) : query.startAfter(after)
          if (effectiveRepositoryPermission({ ownerId }, subject, account).canRead) {
            return (await transaction.get(withCursor(ordered.select('name')))).docs.map((doc) => ({
              id: doc.id,
              name: doc.get('name') as string,
            }))
          }
          const queries = [
            ordered.where('directReaders', 'array-contains', subject),
            ordered.where(
              'directRoles',
              'array-contains-any',
              repositoryRoles.map((role) => ({ uid: subject, role })),
            ),
          ]
          const teams = repositoryTeamIncarnations(ownerId, subject, account)
          const grants = [...teams].flatMap(([id, incarnation]) => {
            const grant = { id, incarnation }
            // Legacy team grants omit the role and are equivalent to a read grant.
            return [grant, ...repositoryRoles.map((role) => ({ ...grant, role }))]
          })
          for (let i = 0; i < grants.length; i += 30)
            queries.push(ordered.where('teamReads', 'array-contains-any', grants.slice(i, i + 30)))
          const pages = await Promise.all(
            queries.map((query) =>
              transaction.get(
                withCursor(
                  query.select('ownerId', 'name', 'directReaders', 'directRoles', 'teamReads'),
                ),
              ),
            ),
          )
          const candidates = new Map(pages.flatMap(({ docs }) => docs.map((doc) => [doc.id, doc])))
          return [...candidates.values()]
            .filter((doc) => {
              const permission = effectiveRepositoryPermission(
                doc.data() as RepositoryDocument,
                subject,
                account,
              )
              return permission.canRead || permission.summaryOnly
            })
            .sort((a, b) => Buffer.compare(Buffer.from(a.id), Buffer.from(b.id)))
            .slice(0, limit)
            .map((doc) => ({ id: doc.id, name: doc.get('name') as string }))
        },
        { readOnly: true },
      )
    },
    /** Finds current direct grants without requiring entry into the owner's account. */
    listDirectlyAccessible(subject: string) {
      return runFirestoreTransaction(
        db,
        async (transaction) =>
          (await directAccessDocuments(transaction, subject)).flatMap((doc) => {
            const repository = doc.data() as RepositoryDocument
            const permission = effectiveRepositoryPermission(repository, subject)
            return permission.canRead || permission.summaryOnly
              ? [{ id: doc.id, ownerId: repository.ownerId, name: repository.name }]
              : []
          }),
        { readOnly: true },
      )
    },
    async createInTransaction(
      transaction: Transaction,
      creation: RepositoryCreation,
      ownerVersion?: number,
    ) {
      if (!validRepositoryCreation(creation)) return false
      const { repository, version } = creation
      const {
        id,
        name,
        owner: { id: ownerId },
      } = repository
      const nameKey = name.toLowerCase()
      const reference = repositories.doc(id)
      const reservation = nameRef(ownerId, nameKey)
      const history = db.collection('repositoryVersionControls').doc(id)
      const [record, reserved, retained] = await readSnapshots(transaction, [
        reference,
        reservation,
        history,
      ])
      if (
        record.exists ||
        reserved.exists ||
        retained.exists ||
        !(await matchesOwnerSnapshot(transaction, ownerId, ownerVersion))
      )
        return false
      transaction.create(reference, {
        ownerId,
        name,
        nameKey,
        archived: false,
      } satisfies RepositoryDocument)
      transaction.create(reservation, { repositoryId: id })
      transaction.create(history, storeHistory(transaction, history, version))
      return true
    },
    /** Create once for an optional actor-scoped intent; retain its receipt beyond container deletion.
     * Older callers without requestId retain name-conflict behavior. Fork/template use createInTransaction.
     */
    create(
      creation: RepositoryCreation,
      actorId: string,
      ownerVersion?: number,
      requestId?: string,
    ) {
      if (
        !validRepositoryCreation(creation) ||
        !isUnbornVersionHistory(creation.version) ||
        creation.version.branches[0]?.createdBy !== actorId
      )
        return Promise.resolve(false as const)
      const { repository } = creation
      const receipt =
        requestId === undefined ? undefined : creations.doc(stableTupleKey([actorId, requestId]))
      const fingerprint = stableTupleKey([repository.owner.id, repository.name])
      return runFirestoreTransaction(db, async (transaction) => {
        if (receipt) {
          const recorded = await transaction.get(receipt)
          if (recorded.exists) {
            if (
              recorded.get('fingerprint') !== fingerprint ||
              !(await matchesOwnerSnapshot(transaction, repository.owner.id, ownerVersion))
            )
              return false as const
            const id = recorded.get('repositoryId')
            const current = typeof id === 'string' ? await read(id, transaction) : undefined
            // A receipt is not authorization and cannot recreate a deleted or transferred resource.
            if (
              !current ||
              current.ownerId !== repository.owner.id ||
              (current.ownerGeneration ?? 0) !== 0
            )
              return false as const
            return { id: id as string, name: current.name }
          }
        }
        if (!(await this.createInTransaction(transaction, creation, ownerVersion)))
          return false as const
        if (receipt) transaction.create(receipt, { repositoryId: repository.id, fingerprint })
        return { id: repository.id, name: repository.name }
      })
    },
    rename(ownerId: string, id: string, name: string, version?: number, expectedVersion?: number) {
      return change(
        ownerId,
        id,
        version,
        async (transaction, current) => {
          if (current.archived || !canAdvanceVersion(current.governanceVersion ?? 0)) return false
          const nameKey = name.toLowerCase()
          if (nameKey !== current.nameKey) {
            const reservation = nameRef(ownerId, nameKey)
            if ((await transaction.get(reservation)).exists) return false
            transaction.create(reservation, { repositoryId: id })
            transaction.delete(nameRef(ownerId, current.nameKey))
          }
          transaction.update(repositories.doc(id), {
            name,
            nameKey,
            governanceVersion: (current.governanceVersion ?? 0) + 1,
          })
          return true
        },
        expectedVersion,
      )
    },
    setAddress(
      ownerId: string,
      id: string,
      address: string | null,
      version?: number,
      actor?: string,
      addressRadiusMeters: number | null = null,
      addressCenter: string | null = null,
      expectedVersion?: number,
    ) {
      return change(
        ownerId,
        id,
        version,
        async (transaction, current) => {
          if (actor && !(await authorization(transaction, id, actor, current))?.access.canMaintain)
            return false
          if (current.archived || !canAdvanceVersion(current.governanceVersion ?? 0)) return false
          transaction.update(repositories.doc(id), {
            address: address ?? FieldValue.delete(),
            addressRadiusMeters: addressRadiusMeters ?? FieldValue.delete(),
            addressCenter: addressCenter ?? FieldValue.delete(),
            governanceVersion: (current.governanceVersion ?? 0) + 1,
          })
          return true
        },
        expectedVersion,
      )
    },
    setDescription(
      ownerId: string,
      id: string,
      description: string | null,
      version?: number,
      actor?: string,
      expectedVersion?: number,
    ) {
      return change(
        ownerId,
        id,
        version,
        async (transaction, current) => {
          if (actor && !(await authorization(transaction, id, actor, current))?.access.canMaintain)
            return false
          if (current.archived || !canAdvanceVersion(current.governanceVersion ?? 0)) return false
          transaction.update(repositories.doc(id), {
            description: description ?? FieldValue.delete(),
            governanceVersion: (current.governanceVersion ?? 0) + 1,
          })
          return true
        },
        expectedVersion,
      )
    },
    setArchived(
      ownerId: string,
      id: string,
      archived: boolean,
      version?: number,
      expectedVersion?: number,
    ) {
      return change(
        ownerId,
        id,
        version,
        (transaction, current) =>
          Promise.try(() => {
            if (current.archived === archived) return true
            if (!canAdvanceVersion(current.governanceVersion ?? 0)) return false
            transaction.update(repositories.doc(id), {
              archived,
              governanceVersion: (current.governanceVersion ?? 0) + 1,
            })
            return true
          }),
        expectedVersion,
      )
    },
    setVisibility: ((input, ownerVersion) =>
      change(input.ownerId, input.id, ownerVersion ?? undefined, (transaction, repository) =>
        Promise.try(() => {
          const current = repository.visibility ?? { visible: false, version: 0 }
          if (input.visible && repository.archived) return false
          if (current.version === input.version + 1 && current.visible === input.visible)
            return true
          if (current.version !== input.version || !canAdvanceVersion(current.version)) return false
          transaction.update(repositories.doc(input.id), {
            visibility: { visible: input.visible, version: input.version + 1 },
          })
          return true
        }),
      )) satisfies SetVisibility,
    transfer: ((intent, sourceVersion, destinationVersion) =>
      runFirestoreTransaction(db, async (transaction, scope) => {
        const { repositoryId, subject, requestId, sourceOwnerId, destinationOwnerId } = intent
        if (sourceOwnerId === destinationOwnerId) return false
        const id = stableTupleKey([repositoryId, subject, requestId])
        const receipt = transfers.doc(id)
        const current = await read(repositoryId, transaction)
        if (
          !current ||
          current.archived ||
          !(await matchesOwnerSnapshot(transaction, sourceOwnerId, sourceVersion ?? undefined)) ||
          !(await matchesOwnerSnapshot(
            transaction,
            destinationOwnerId,
            destinationVersion ?? undefined,
          ))
        )
          return false
        const recorded = await transaction.get(receipt)
        if (recorded.exists)
          return (
            current.ownerId === destinationOwnerId &&
            recorded.get('sourceOwnerId') === sourceOwnerId &&
            recorded.get('destinationOwnerId') === destinationOwnerId &&
            recorded.get('destinationGeneration') === (current.ownerGeneration ?? 0) &&
            recorded.get('expectedVersion') === intent.expectedVersion
          )
        if (
          current.ownerId !== sourceOwnerId ||
          !canAdvanceVersion(current.ownerGeneration ?? 0) ||
          !canAdvanceVersion(current.governanceVersion ?? 0) ||
          !canAdvanceVersion(current.accessVersion ?? 0) ||
          !canAdvanceVersion(current.visibility?.version ?? 0) ||
          (intent.expectedVersion !== undefined &&
            intent.expectedVersion !== (current.governanceVersion ?? 0))
        )
          return false
        const reservation = nameRef(destinationOwnerId, current.nameKey)
        if ((await transaction.get(reservation)).exists) return false
        const unlink = await prepareProjectRepositoryUnlink(scope, repositoryId)
        const affected = await affectedAccessScopes(scope, current, destinationOwnerId)
        const destinationGeneration = (current.ownerGeneration ?? 0) + 1
        transaction.create(receipt, {
          repositoryId,
          sourceOwnerId,
          destinationOwnerId,
          destinationGeneration,
          ...(intent.expectedVersion !== undefined && {
            expectedVersion: intent.expectedVersion,
          }),
        })
        transaction.create(reservation, { repositoryId })
        transaction.delete(nameRef(sourceOwnerId, current.nameKey))
        transaction.update(repositories.doc(repositoryId), {
          ownerId: destinationOwnerId,
          ownerGeneration: destinationGeneration,
          governanceVersion: (current.governanceVersion ?? 0) + 1,
          teamReads: [],
          directReaders: [],
          directRoles: [],
          accessVersion: (current.accessVersion ?? 0) + 1,
          visibility: { visible: false, version: (current.visibility?.version ?? 0) + 1 },
        })
        for (const scopeId of affected) publishAccountAccessChange(scope, scopeId)
        unlink()
        return true
      })) satisfies Transfer,
    namedAccessWith,
    namedAccess(subject: string, command: NamedAccessCommand) {
      return runFirestoreTransaction(db, (tx) => namedAccessWith(tx, subject, command))
    },
    changeTeamRead(
      ownerId: string,
      id: string,
      version: number,
      grant: { id: string; incarnation: string; role?: RepositoryRole },
      action: 'grant' | 'revoke',
      expectedAccessVersion?: number,
      affectedMembers: ReadonlyArray<string> = [],
      actor?: string,
    ) {
      return change(ownerId, id, version, async (transaction, repository) => {
        if (actor && !(await this.permission(transaction, id, actor))?.canManageAccess) return false
        if (
          (expectedAccessVersion !== undefined &&
            expectedAccessVersion !== (repository.accessVersion ?? 0)) ||
          (repository.archived && action === 'grant')
        )
          return false
        const previous = repository.teamReads ?? []
        const existing = previous.find(
          (entry) => entry.id === grant.id && entry.incarnation === grant.incarnation,
        )
        if (
          action === 'revoke'
            ? !existing
            : existing && (existing.role ?? 'read') === (grant.role ?? 'read')
        )
          return true
        if (!canAdvanceVersion(repository.accessVersion ?? 0)) return false
        const teamReads =
          action === 'grant'
            ? [...previous.filter((item) => item.id !== grant.id), grant]
            : previous.filter(
                (item) => item.id !== grant.id || item.incarnation !== grant.incarnation,
              )
        transaction.update(repositories.doc(id), {
          teamReads,
          accessVersion: (repository.accessVersion ?? 0) + 1,
        })
        return withFirestoreTransactionScope(db, transaction, (scope) =>
          Promise.try(() => {
            for (const uid of affectedMembers) publishAccountAccessChange(scope, uid)
            publishAccountAccessChange(scope, ownerId)
            return true
          }),
        )
      })
    },
    remove(ownerId: string, id: string, version?: number, expectedVersion?: number) {
      return change(
        ownerId,
        id,
        version,
        async (transaction, current) => {
          const within = (source: string) => db.collection(source).where('repositoryId', '==', id)
          // A creation-only root is structural; any retained history or workflow reference blocks deletion.
          const history = db.collection('repositoryVersionControls').doc(id)
          const currentVersion = (await transaction.get(history)).data() as VersionState | undefined
          if (
            (currentVersion &&
              (currentVersion.repositoryId !== id ||
                !canDiscardInitialVersionHistory(currentVersion))) ||
            !(await transaction.get(repositories.doc(id).collection('actionRuns').limit(1))).empty
          )
            return false
          const dependencies = [
            // Retained appointment and calendar history still prevents empty-repository deletion.
            within('scheduleAppointments'),
            within('scheduleCalendarEntries'),
            // Archived agreements still prevent deleting the source of their evidence.
            ...['issues', 'discussions', 'wikiPages', 'contracts'].map(within),
            repositories.doc(id).collection('activityOwners'),
            within('labels').where('deleted', '==', false),
            within('milestones').where('state', 'in', ['open', 'closed']),
          ]
          for (const query of dependencies) {
            if (!(await transaction.get(query.limit(1))).empty) return false
          }
          return withFirestoreTransactionScope(db, transaction, async (scope) => {
            if (await hasRepositoryFiles(scope, id)) return false
            if (await hasRepositoryAnnouncements(scope, id)) return false
            if (await repositoryHasFinancialFacts(scope, id)) return false
            const clearSubscriptions = await prepareRepositorySubscriptionRemoval(scope, id)
            const unlink = await prepareProjectRepositoryUnlink(scope, id)
            const affected = await affectedAccessScopes(scope, current)
            const remaining = await Promise.all([
              ...[
                'repositoryStars',
                'labels',
                'milestones',
                'repositoryTransfers',
                'repositoryTrafficDays',
              ].map((source) => transaction.get(within(source))),
              transaction.get(within('discussionCategories')),
            ])
            unlink()
            clearSubscriptions()
            for (const category of remaining.at(-1)!.docs) {
              const key = stableTupleKey([id, String(category.get('name')).toLowerCase()])
              transaction.delete(db.collection('discussionCategoryNames').doc(key))
            }
            for (const collection of remaining) {
              for (const record of collection.docs) transaction.delete(record.ref)
            }
            for (const counter of ['issueNumbers', 'milestoneNumbers', 'discussionNumbers']) {
              transaction.delete(db.collection(counter).doc(id))
            }
            transaction.delete(nameRef(ownerId, current.nameKey))
            for (const scopeId of affected) publishAccountAccessChange(scope, scopeId)
            if (currentVersion) transaction.delete(history)
            transaction.delete(repositories.doc(id))
            return true
          })
        },
        expectedVersion,
      )
    },
  }
}

/** Provider shape for other Repository adapters; composition binds the collaborators. */
export type RepositoryProvider = (db: Firestore) => ReturnType<typeof createFirestoreRepositories>

/** Read only from the caller's active attempt. Public summaries and full read access retain distinct checks. */
export function repositoryReader(scope: TransactionScope, repositories: RepositoryProvider) {
  const store = repositories(firestoreTransaction(scope).db)
  const tx = () => firestoreTransaction(scope).transaction
  return {
    publicSummarySource: (id: string) => store.publicSummarySource(id, scope),
    readableMany: (ids: ReadonlyArray<string>, subject: string) =>
      store.readableMany(ids, subject, tx()),
    permission: (id: string, subject: string) => store.permission(tx(), id, subject),
    readable: (id: string, subject: string) => store.readable(id, subject, tx()),
    readableScope: (id: string, subject: string) => store.readableScope(tx(), id, subject),
    scope: (input: RepositoryScope, required?: 'read' | 'triage' | 'write' | 'maintain') =>
      store.scope(tx(), input, required),
    async scopeState(id: string) {
      const repository = await store.read(id, tx())
      if (!repository) return
      return {
        ownerId: repository.ownerId,
        incarnation: String(repository.ownerGeneration ?? 0),
        public: canReadPublicRepositorySummary(repository),
        archived: Boolean(repository.archived),
      }
    },
  }
}

/** Join the invitation's transaction, including membership checks and access-change effects. */
export function repositoryInvitationAccess(
  repositories: RepositoryProvider,
  scope: TransactionScope,
  actor: string,
  command: NamedAccessCommand,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return repositories(db).namedAccessWith(transaction, actor, command)
}

export async function hasOwnedRepositories(scope: TransactionScope, ownerId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return !(
    await transaction.get(db.collection('repositories').where('ownerId', '==', ownerId).limit(1))
  ).empty
}

export async function repositoryDirectCollaborators(scope: TransactionScope, ownerId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const result = await transaction.get(
    db.collection('repositories').where('ownerId', '==', ownerId),
  )
  return result.docs.map((doc) => ({
    repositoryId: doc.id,
    collaborators: ((doc.data() as RepositoryDocument).directRoles ?? []).map((grant) => grant.uid),
  }))
}

/** Resolve the store from the active database. Refuse a delayed write once that attempt closes. */
export async function prepareDirectAccessRemoval(
  repositories: RepositoryProvider,
  scope: TransactionScope,
  subject: string,
) {
  return repositories(firestoreTransaction(scope).db).prepareDirectAccessRemoval(scope, subject)
}
