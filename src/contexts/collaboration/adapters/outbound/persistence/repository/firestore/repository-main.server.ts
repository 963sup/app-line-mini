import { canAdvanceVersion } from '../../../../../../../core/resource/resource-version.core.ts'
import type {
  AdditionalSite,
  NamedAccessCommand,
  RepositoryCreation,
  RepositoryFeatures,
  RepositoryMetadata,
  SetVisibility,
  Transfer,
  VersionState,
} from '../../../../../contracts/repository-persistence.api.ts'
import type { RepositoryAccessTarget } from '../../../../../contracts/repository-public.api.ts'
import {
  queryDocuments,
  readSnapshots,
} from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-query-documents.server.ts'
import { primaryDocumentLanguage, storeHistory } from './repository-version-bodies.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { AccountOwnershipFacts } from '../../../../../../governance/contracts/organization-public.api.ts'
import type { RepositoryRole } from '../../../../../../governance/contracts/iam-public.api.ts'
import {
  disclosedTeams,
  evaluateResourceOwnerAccess,
  isAccountMember,
  repositoryTeamIncarnations,
} from '../../../../../../governance/contracts/organization-persistence.api.ts'
import { repositoryRoles } from '../../../../../../governance/contracts/iam-public.api.ts'
import {
  acceptsRepositoryScope,
  canListRepository,
  canReadPublicRepositorySummary,
  canReadRepository,
  changeDirectGrant,
  changeRepositoryPublication,
  changeRepositoryTeamGrant,
  compareRepositoryNames,
  effectiveRepositoryPermission,
  emptyMetadata,
  isUnbornVersionHistory,
  matchesRepositoryCreation,
  matchesRepositoryMove,
  nextGovernanceVersion,
  organizationMapRow,
  outsideRepositoryEntry,
  repositoryCollaborators,
  repositoryDisclosure,
  repositoryRetentionChecks,
  repositoryTeamDirectory,
  transferRepositoryOwnership,
  validRepositoryCreation,
} from '../../../../../contracts/repository-persistence.api.ts'
import { FieldPath, FieldValue } from 'firebase-admin/firestore'
import type { Firestore, Query, Transaction } from 'firebase-admin/firestore'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'

export type RepositoryDocument = {
  additionalSites?: Array<AdditionalSite>
  ownerId: string
  name: string
  features?: RepositoryFeatures
  homepage?: string
  description?: string
  snapshotWorkflowEnabled?: boolean
  metadata?: RepositoryMetadata
  address?: string
  addressCenter?: string
  addressRadiusMeters?: number
  directRoles?: Array<{ uid: string; role: RepositoryRole }>
  directReaders?: Array<string>
  ownerGeneration: number
  governanceVersion: number
  accessVersion: number
  nameKey: string
  archived: boolean
  visibility?: { visible: boolean; version: number; kind?: 'internal' }
  teamReads?: Array<{ id: string; incarnation: string; role?: RepositoryRole }>
}
export type RepositoryScope = RepositoryAccessTarget

/** Validate complete documents only. A missing generation cannot establish an initial grant. */
export function storedRepository(
  data: FirebaseFirestore.DocumentData | undefined,
): RepositoryDocument {
  if (!data) throw Error('Missing repository document')
  const { ownerGeneration, governanceVersion, accessVersion, teamReads } = data
  if (
    ![ownerGeneration, governanceVersion, accessVersion].every(
      (value) => Number.isSafeInteger(value) && value >= 0,
    ) ||
    (teamReads !== undefined &&
      (!Array.isArray(teamReads) ||
        !teamReads.every(
          (grant) =>
            typeof grant?.id === 'string' &&
            grant.id.length > 0 &&
            typeof grant.incarnation === 'string' &&
            grant.incarnation.length > 0 &&
            repositoryRoles.includes(grant.role),
        )))
  )
    throw Error('Invalid repository authorization snapshot')
  return data as RepositoryDocument
}

/**
 * Cross-owner dependencies needed by Repository persistence. Composition supplies source-owned
 * operations, all with the caller's transaction scope; this adapter never opens another owner's collection.
 */
export type RepositoryCollaborators = {
  ownerLogin: (
    scope: TransactionScope,
    owner: { id: string; kind: 'User' | 'Organization' },
  ) => Promise<string | undefined>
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
  prepareRepositoryRemoval: (
    scope: TransactionScope,
    repositoryId: string,
  ) => Promise<(() => void) | undefined>
  prepareProjectRepositoryUnlink: (
    scope: TransactionScope,
    repositoryId: string,
  ) => Promise<() => void>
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
    prepareRepositoryRemoval,
    prepareProjectRepositoryUnlink,
  } = collaborators

  const repositories = db.collection('repositories')
  const names = db.collection('repositoryNames')
  const transfers = db.collection('repositoryTransfers')
  const creations = db.collection('repositoryCreationReceipts')

  function nameRef(ownerId: string, nameKey: string) {
    const key = stableTupleKey([ownerId, nameKey])
    return names.doc(key)
  }

  // Historical keys do not reserve names. A live reservation always wins.
  function previous(ownerId: string, nameKey: string) {
    return names.doc(stableTupleKey(['previous', ownerId, nameKey]))
  }
  function matchesOwnerSnapshot(transaction: Transaction, ownerId: string, version?: number) {
    return withFirestoreTransactionScope(db, transaction, (scope) =>
      matchesResourceOwnerSnapshot(scope, ownerId, version),
    )
  }

  // Account names version independently of the roster. Pin both in the transaction.
  async function creationOwnerLogin(
    transaction: Transaction,
    creation: RepositoryCreation,
    expected?: string,
  ) {
    const current = await withFirestoreTransactionScope(db, transaction, (scope) =>
      collaborators.ownerLogin(scope, creation.repository.owner),
    )
    return expected === undefined || current === expected ? current : undefined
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
    const data = (transaction ? await transaction.get(ref) : await ref.get()).data()
    return data && storedRepository(data)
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
        ownerGeneration: repository.ownerGeneration,
        archived: repository.archived === true,
        ...effectiveRepositoryPermission(repository, subject, account),
      },
    }
  }
  async function readable(id: string, subject: string, transaction: Transaction) {
    const result = await authorization(transaction, id, subject)
    return result?.access.canRead ? result.repository : undefined
  }
  async function readableMany(
    ids: ReadonlyArray<string>,
    subject: string,
    transaction: Transaction,
  ) {
    const result = new Map<string, RepositoryDocument>()
    if (!ids.length) return result
    const snapshots = await transaction.getAll(...ids.map((id) => repositories.doc(id)))
    const rows = snapshots.flatMap((doc) =>
      doc.exists ? [{ id: doc.id, repo: storedRepository(doc.data()) }] : [],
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
  }
  async function visibleForks(tx: Transaction, id: string, subject: string, preview = false) {
    return (await readForks(tx, id, subject, preview)).rows
  }
  async function readForks(
    tx: Transaction,
    id: string,
    subject: string,
    preview: boolean,
    rootId?: string,
  ) {
    const query = db
      .collection('repositoryVersionControls')
      .where(rootId ? 'fork.rootRepositoryId' : 'fork.parentRepositoryId', '==', rootId ?? id)
      .select('fork.createdAt', 'fork.parentRepositoryId')
    let networkCount = 0
    const result = await tx.get(preview ? query.limit(32) : query)
    const rows = []
    for (let offset = 0; offset < result.docs.length; offset += 32) {
      const batch = result.docs.slice(offset, offset + 32)
      const authorized = await readableMany(
        batch.map((doc) => doc.id),
        subject,
        tx,
      )
      networkCount += authorized.size
      for (const doc of batch) {
        if (doc.get('fork.parentRepositoryId') !== id) continue
        const repo = authorized.get(doc.id)
        if (repo)
          rows.push({
            repositoryId: doc.id,
            ownerId: repo.ownerId,
            name: repo.name,
            description: repo.description ?? null,
            private: !canReadPublicRepositorySummary(repo),
            createdAt: doc.get('fork.createdAt') as number,
            updatedAt: doc.updateTime.toMillis(),
          })
      }
    }
    return { rows, networkCount }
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
  async function memberRepositories(
    tx: Transaction,
    subject: string,
    memberOwners: Array<string>,
    facts?: { sort: string; type?: string },
  ) {
    const grants = await directAccessDocuments(tx, subject)
    const direct = new Map<string, typeof grants>()
    for (const doc of grants) {
      const owner = storedRepository(doc.data()).ownerId
      const group = direct.get(owner)
      if (group) group.push(doc)
      else direct.set(owner, [doc])
    }
    const owners = new Set([...memberOwners, ...direct.keys()])
    owners.delete(subject)
    const results = []
    for (const owner of owners) {
      results.push(
        ...(await listVisibleInTransaction(
          tx,
          owner,
          subject,
          undefined,
          'directory',
          undefined,
          false,
          facts,
          direct.get(owner) ?? [],
        )),
      )
    }
    return results
  }
  async function listVisibleInTransaction(
    transaction: Transaction,
    ownerId: string,
    subject: string,
    teamId?: string,
    projection: 'summary' | 'directory' | 'activity' = 'summary',
    repositoryId?: string,
    organizationMap = false,
    directoryFacts?: { sort: string; type?: string },
    direct?: Awaited<ReturnType<typeof directAccessDocuments>>,
  ) {
    const account = ownerId.startsWith('organization:')
      ? await withFirestoreTransactionScope(db, transaction, (scope) =>
          readAccountOwnership(ownerId, scope),
        )
      : undefined
    const member = account?.id === ownerId && isAccountMember(subject, account)
    if (organizationMap && !member) return []
    const teams = teamId ? repositoryTeamIncarnations(ownerId, subject, account, teamId) : undefined
    if (teams?.size === 0) return []
    const documents = repositoryId
      ? (await transaction.get(repositories.where(FieldPath.documentId(), '==', repositoryId))).docs
      : ownerId === subject || isAccountMember(subject, account)
        ? await queryDocuments(transaction, repositories.where('ownerId', '==', ownerId))
        : (direct ?? (await directAccessDocuments(transaction, subject)))
    const visible = documents
      .flatMap((doc) => {
        const repository = storedRepository(doc.data())
        if (
          teams &&
          !repository.teamReads?.some(
            (grant) => grant.incarnation && teams.get(grant.id) === grant.incarnation,
          )
        )
          return []
        const permission = effectiveRepositoryPermission(repository, subject, account)
        if (organizationMap) {
          const mapped = organizationMapRow(ownerId, member, permission, repository)
          return mapped ? [{ id: doc.id, ...mapped }] : []
        }
        const disclosure = repositoryDisclosure(permission, projection, Boolean(repositoryId))
        return repository.ownerId === ownerId && disclosure
          ? [
              {
                id: doc.id,
                name: repository.name,
                ...(repository.metadata?.isTemplate && { isTemplate: true }),
                ...(repository.features && { features: repository.features }),
                ...(directoryFacts &&
                  permission.canRead && {
                    createdAt: doc.createTime.toMillis(),
                    modifiedAt: doc.updateTime.toMillis(),
                    member: ownerId !== subject,
                    directoryOwnerId: ownerId,
                  }),
                // A cache discriminator for one authorized detail read, never a credential.
                ...(disclosure.viewGeneration && {
                  viewGeneration: stableTupleKey([
                    'repository.view',
                    subject,
                    ownerId,
                    doc.id,
                    account?.version ?? null,
                    repository.ownerGeneration,
                    repository.accessVersion,
                    permission.role ?? null,
                  ]),
                }),
                ...(disclosure.capabilities && { capabilities: disclosure.capabilities }),
                ...(disclosure.collaborationRole && {
                  collaborationRole: permission.role,
                }),
                ...(disclosure.directory &&
                  repository.address && {
                    address: repository.address,
                    ...(disclosure.addressCenter &&
                      disclosure.governanceVersion &&
                      repository.additionalSites && {
                        additionalSites: repository.additionalSites,
                      }),
                    ...(disclosure.addressCenter &&
                      repository.addressCenter && { addressCenter: repository.addressCenter }),
                    ...(repository.addressRadiusMeters !== undefined && {
                      addressRadiusMeters: repository.addressRadiusMeters,
                    }),
                  }),
                ...(disclosure.directory &&
                  repository.description && { description: repository.description }),
                ...(disclosure.directory &&
                  repository.homepage && { homepage: repository.homepage }),
                ...((disclosure.modifiedAt ||
                  (projection === 'directory' && ownerId === subject && permission.canRead)) && {
                  modifiedAt: doc.updateTime.toMillis(),
                }),
                ...(permission.summaryOnly && {
                  summaryOnly: true as const,
                }),
                ...(disclosure.governanceVersion && {
                  governanceVersion: repository.governanceVersion,
                }),
                ...(repository.visibility && { visibility: repository.visibility }),
                ...(repository.archived && { archived: true as const }),
              },
            ]
          : []
      })
      .sort(compareRepositoryNames)
    if (!directoryFacts) return visible
    const refs = visible
      .filter((row) => 'createdAt' in row)
      .map((row) => db.collection('repositoryVersionControls').doc(row.id))
    const history = new Map<
      string,
      {
        forkCount?: number
        networkCount?: number
        language?: string | null
        stars?: number
        subscribers?: number
        openWork?: number
        fork: boolean
        pushedAt?: number
        versionStartedAt?: number
        defaultBranch?: string
        retainedBytes?: number
        historyLoaded: boolean
      }
    >()
    for (let i = 0; i < refs.length; i += 40) {
      const [first, ...rest] = refs.slice(i, i + 40)
      for (const doc of await readSnapshots(transaction, [first, ...rest], {
        fieldMask:
          directoryFacts.sort === 'pushed'
            ? [
                'fork',
                'defaultBranch',
                'retainedBytes',
                'commits',
                'branches',
                ...(repositoryId ? ['pulls'] : []),
              ]
            : ['fork', 'defaultBranch'],
      })) {
        if (!doc.exists) continue
        const commits = doc.get('commits') as Array<{ committedAt: number }> | undefined
        const branches = doc.get('branches') as VersionState['branches'] | undefined
        const start = branches?.find((row) => row.name === doc.get('defaultBranch'))?.createdAt
        const latest = commits?.reduce((t, x) => Math.max(t, x.committedAt), 0)
        const branch: unknown = doc.get('defaultBranch')
        // Only the authorized detail path loads proposal history. Directory pages avoid per-row queries.
        let social
        let openWork
        if (repositoryId === doc.id && directoryFacts.sort === 'pushed') {
          const pulls = doc.get('pulls') as VersionState['pulls'] | undefined
          const current = documents.find((candidate) => candidate.id === doc.id)
          if (!current) continue
          const repository = storedRepository(current.data())
          const fork = doc.get('fork') as VersionState['fork']
          const [forks, language, issues, stars, watchers] = await Promise.all([
            readForks(transaction, doc.id, subject, false, fork?.rootRepositoryId ?? doc.id),
            primaryDocumentLanguage(transaction, doc.ref, {
              defaultBranch: doc.get('defaultBranch'),
              branches: doc.get('branches'),
              commits: doc.get('commits'),
            }),
            transaction.get(
              db
                .collection('issues')
                .where('repositoryId', '==', doc.id)
                .where('closeReason', '==', null)
                .count(),
            ),
            transaction.get(
              db.collection('repositoryStars').where('repositoryId', '==', doc.id).count(),
            ),
            withFirestoreTransactionScope(db, transaction, (scope) =>
              repositoryWatchers(scope, doc.id),
            ),
          ])
          social = {
            forkCount: forks.rows.length,
            networkCount: forks.networkCount,
            language,
            stars: stars.data().count,
            subscribers: eligibleWatchers(repository, account, watchers).length,
          }
          openWork =
            issues.data().count + (pulls?.filter((p) => p.request.state === 'open').length ?? 0)
        }
        const bytes: unknown = doc.get('retainedBytes')
        history.set(doc.id, {
          ...(typeof bytes === 'number' &&
            Number.isSafeInteger(bytes) &&
            bytes >= 0 && { retainedBytes: bytes }),
          ...social,
          ...(openWork !== undefined && { openWork }),
          fork: Boolean(doc.get('fork')),
          historyLoaded: directoryFacts.sort === 'pushed',
          ...(typeof branch === 'string' && { defaultBranch: branch }),
          ...(start !== undefined && { versionStartedAt: start }),
          ...(commits?.length && latest !== undefined && { pushedAt: latest }),
        })
      }
    }
    return visible.map((row) => ({
      ...row,
      ...history.get(row.id),
    }))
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
        (expectedVersion !== undefined && expectedVersion !== current.governanceVersion) ||
        !(await matchesOwnerSnapshot(transaction, ownerId, version))
      )
        return false
      return write(transaction, current)
    })
  }

  function eligibleWatchers(
    repository: RepositoryDocument,
    account: AccountOwnershipFacts | undefined,
    watchers: Array<string>,
  ) {
    return watchers.filter((uid) => effectiveRepositoryPermission(repository, uid, account).canRead)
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
          watchers: eligibleWatchers(current, facts, watchers),
          stargazers: stars.docs.map((doc) => String(doc.get('subject'))).sort(),
        } as const
      }
      if (command.action === 'inspect-direct') {
        const teams = disclosedTeams(subject, facts)
        const listed = new Set(teams.map((team) => team.id))
        const directory = repositoryCollaborators(current, facts?.members, (uid) =>
          effectiveRepositoryPermission(current, uid, facts),
        )
        const profiles = await accountPublicProfileLabels(scope, directory.collaborators)
        return {
          status: 'ok',
          name: current.name,
          ownerGeneration: current.ownerGeneration,
          archived: current.archived,
          version: current.accessVersion,
          directReaders: directory.directReaders,
          directRoles: current.directRoles ?? [],
          collaborators: directory.collaborators,
          effectiveAccess: directory.effectiveAccess.map((entry) => ({
            ...entry,
            sources: entry.sources.map((source) =>
              source.teamId && !listed.has(source.teamId)
                ? { source: source.source, role: source.role }
                : source,
            ),
            ...profiles.get(entry.uid),
          })),
          outsideCollaborators: directory.outsideCollaborators,
          alsoHasAccess: directory.alsoHasAccess,
          owners: directory.owners,
          basePermission: facts ? (facts.repositoryBasePermission ?? 'read') : null,
          teams: repositoryTeamDirectory(current.ownerId, teams).assignedTeams(current.teamReads),
        } as const
      }
      let decision = changeDirectGrant(current, command, Boolean(facts))
      if (decision.status === 'check-user') {
        const exists = await accountUserExists(scope, command.uid)
        decision = changeDirectGrant(current, command, Boolean(facts), exists)
      }
      if (decision.status === 'check-user')
        throw new Error('Direct grant still requires a user check')
      if (decision.status !== 'ok') return { status: decision.status } as const
      if (decision.update) {
        tx.update(repositories.doc(command.repositoryId), decision.update)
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
      if (documents.some((doc) => !canAdvanceVersion(doc.get('accessVersion')))) return
      return () => {
        const { transaction: tx } = firestoreTransaction(scope)
        for (const doc of documents) {
          const record = storedRepository(doc.data())
          tx.update(doc.ref, {
            directReaders: FieldValue.arrayRemove(subject),
            directRoles: (record.directRoles ?? []).filter((grant) => grant.uid !== subject),
            accessVersion: record.accessVersion + 1,
          })
          publishAccountAccessChange(scope, record.ownerId)
        }
      }
    },
    async byName(tx: Transaction, ownerId: string, key: string) {
      const active = await tx.get(nameRef(ownerId, key))
      const binding = active.exists ? active : await tx.get(previous(ownerId, key))
      const id: unknown = binding.get('repositoryId')
      if (typeof id !== 'string' || !id || id.includes('/')) return
      const record = await read(id, tx)
      if (!record) return
      if (active.exists && (record.ownerId !== ownerId || record.nameKey !== key)) return
      if (
        !active.exists &&
        (await tx.get(nameRef(record.ownerId, record.nameKey))).get('repositoryId') !== id
      )
        return
      return {
        id,
        ownerId: record.ownerId,
        name: record.name,
        generation: String(record.ownerGeneration),
      }
    },
    async publicSummarySource(id: string, scope?: TransactionScope) {
      const record = await read(id, scope && firestoreTransaction(scope).transaction)
      if (record)
        return {
          name: record.name,
          ownerId: record.ownerId,
          ownerGeneration: record.ownerGeneration,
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
    /** Keep every community identity check on the viewer's authorized roster snapshot. */
    async communityReader(tx: Transaction, id: string, subject: string, ownerId: string) {
      const result = await authorization(tx, id, subject)
      if (!result?.access.canRead || result.repository.ownerId !== ownerId) return
      return (uid: string) => canReadRepository(result.repository, uid, result.account)
    },
    async forkOwnerVersion(tx: Transaction, organizationId: string, subject: string) {
      if (!organizationId.startsWith('organization:')) return
      const account = await withFirestoreTransactionScope(db, tx, (scope) =>
        readAccountOwnership(organizationId, scope),
      )
      const access = evaluateResourceOwnerAccess(subject, organizationId, account)
      if (access?.canManage && access.ownerVersion !== null) return access.ownerVersion
    },
    async readableScope(tx: Transaction, id: string, subject: string) {
      const result = await authorization(tx, id, subject)
      if (!result?.access.canRead) return
      const { repository, access, account } = result
      return {
        repository,
        canWrite: access.canWrite,
        collaborator: access.sources.some(({ source }) => source !== 'internal'),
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
    visibleForks,
    readableMany,
    async scope(
      transaction: Transaction,
      input: RepositoryScope,
      required: 'read' | 'triage' | 'write' | 'maintain' = 'write',
    ) {
      const result = await authorization(transaction, input.repositoryId, input.subject)
      if (!result || !acceptsRepositoryScope(input, result.access, required)) return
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
    listOutsideRepositories(subject: string) {
      return runFirestoreTransaction(
        db,
        async (tx) => {
          const rows = (await directAccessDocuments(tx, subject)).map((doc) => ({
            id: doc.id,
            repo: storedRepository(doc.data()),
          }))
          const owners = [
            ...new Set(
              rows.map((row) => row.repo.ownerId).filter((id) => id.startsWith('organization:')),
            ),
          ]
          if (!owners.length) return []
          const accounts = await withFirestoreTransactionScope(db, tx, (scope) =>
            readAccountsOwnership(scope, owners),
          )
          return rows.flatMap(({ id, repo }) =>
            outsideRepositoryEntry(id, repo, subject, accounts.get(repo.ownerId)),
          )
        },
        { readOnly: true },
      )
    },
    list(
      ownerId: string,
      subject: string,
      teamId?: string,
      repositoryId?: string,
      organizationMap = false,
      directoryFacts?: { sort: string; type?: string },
      memberOwners?: Array<string>,
    ) {
      if (memberOwners && subject === ownerId && directoryFacts) {
        return runFirestoreTransaction(
          db,
          (tx) => memberRepositories(tx, subject, memberOwners, directoryFacts),
          { readOnly: true },
        )
      }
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
            organizationMap,
            directoryFacts,
          ),
        { readOnly: true },
      )
    },
    /** The public catalog exposes the same fields as a public repository summary. */
    async teamRepositoryCount(
      subject: string,
      ownerId: string,
      teamId: string,
      incarnation: string,
    ) {
      return runFirestoreTransaction(
        db,
        async (tx) => {
          const account = await withFirestoreTransactionScope(db, tx, (scope) =>
            readAccountOwnership(ownerId, scope),
          )
          if (
            !account ||
            !isAccountMember(subject, account) ||
            !account.teams?.some(
              (t) =>
                t.id === teamId && t.ownerAccountId === ownerId && t.incarnation === incarnation,
            )
          )
            return
          const rows = await queryDocuments(tx, repositories.where('ownerId', '==', ownerId))
          return rows.filter((doc) => {
            const r = storedRepository(doc.data())
            return (
              r.teamReads?.some((g) => g.id === teamId && g.incarnation === incarnation) &&
              effectiveRepositoryPermission(r, subject, account).canRead
            )
          }).length
        },
        { readOnly: true },
      )
    },
    async personalRepositoryCounts(subject: string, memberOwners: Array<string>) {
      const owned = repositories.where('ownerId', '==', subject)
      return runFirestoreTransaction(
        db,
        async (tx) => {
          const docs = await queryDocuments(
            tx,
            owned.select('visibility', 'directReaders', 'directRoles'),
          )
          let bytes = 0
          for (let i = 0; i < docs.length; i += 40) {
            const [first, ...rest] = docs
              .slice(i, i + 40)
              .map((row) => db.collection('repositoryVersionControls').doc(row.id))
            const snapshots = await readSnapshots(tx, [first, ...rest], {
              fieldMask: ['retainedBytes'],
            })
            for (const snapshot of snapshots) {
              if (!snapshot.exists) continue
              const size: unknown = snapshot.get('retainedBytes')
              if (typeof size !== 'number' || !Number.isSafeInteger(size) || size < 0)
                throw Error('Missing retained size')
              bytes += size
            }
          }
          const grantees = new Set<string>()
          let privateCount = 0
          for (const doc of docs) {
            const row = doc.data() as RepositoryDocument
            if (row.visibility?.visible) continue
            privateCount++
            for (const uid of row.directReaders ?? []) grantees.add(uid)
            for (const grant of row.directRoles ?? []) grantees.add(grant.uid)
          }
          grantees.delete(subject)
          const rows = await memberRepositories(tx, subject, memberOwners)
          const total =
            privateCount +
            rows.filter(
              (row) =>
                !row.summaryOnly && !row.visibility?.visible && row.visibility?.kind !== 'internal',
            ).length
          return {
            disk_usage: Math.ceil(bytes / 1024),
            public_repos: docs.length - privateCount,
            owned_private_repos: privateCount,
            total_private_repos: total,
            collaborators: grantees.size,
          }
        },
        { readOnly: true },
      )
    },
    async publicRepositoryCount(ownerId: string) {
      const result = await repositories
        .where('ownerId', '==', ownerId)
        .where('visibility.visible', '==', true)
        .count()
        .get()
      return result.data().count
    },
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
            return repositoryRoles.map((role) => ({ ...grant, role }))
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
              return canListRepository(permission)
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
            const repository = storedRepository(doc.data())
            const permission = effectiveRepositoryPermission(repository, subject)
            return canListRepository(permission)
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
      expectedLogin?: string,
    ) {
      if (!validRepositoryCreation(creation)) return false
      const login = await creationOwnerLogin(transaction, creation, expectedLogin)
      if (!login) return false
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
        ...(creation.initialTemplate && { metadata: { ...emptyMetadata, isTemplate: true } }),
        ...(repository.description && { description: repository.description }),
        ...(repository.features && { features: repository.features }),
        ...(repository.homepage && { homepage: repository.homepage }),
        ownerId,
        name,
        nameKey,
        archived: false,
        ownerGeneration: 0,
        accessVersion: 0,
        governanceVersion: 0,
      } satisfies RepositoryDocument)
      transaction.create(reservation, { repositoryId: id })
      transaction.create(history, storeHistory(transaction, history, version))
      return login
    },
    /** Preserve resource identity on replay and return the currently verified owner login. */
    create(
      creation: RepositoryCreation,
      actorId: string,
      ownerVersion?: number,
      requestId?: string,
      expectedLogin?: string,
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
      const fingerprint = stableTupleKey([
        repository.owner.id,
        repository.name,
        ...(repository.description ? [repository.description] : []),
        ...(repository.homepage ? ['homepage', repository.homepage] : []),
        ...(creation.initialTemplate ? ['template', 1] : []),
        ...(repository.features ? ['features', JSON.stringify(repository.features)] : []),
      ])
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
            if (!current || !matchesRepositoryCreation(current, repository.owner.id))
              return false as const
            const creationLogin = await creationOwnerLogin(transaction, creation, expectedLogin)
            if (!creationLogin) return false as const
            const at: unknown = recorded.get('createdAt')
            const branch: unknown = recorded.get('defaultBranch')
            if (
              typeof at !== 'number' ||
              !Number.isSafeInteger(at) ||
              at < 0 ||
              typeof branch !== 'string' ||
              !branch
            )
              return false as const
            return {
              id: id as string,
              createdAt: at,
              defaultBranch: branch,
              name: repository.name,
              creationLogin,
            }
          }
        }
        const creationLogin = await this.createInTransaction(
          transaction,
          creation,
          ownerVersion,
          expectedLogin,
        )
        if (!creationLogin) return false as const
        const initial = {
          createdAt: creation.version.branches[0].createdAt,
          defaultBranch: creation.version.defaultBranch,
        }
        if (receipt)
          transaction.create(receipt, {
            ...initial,
            repositoryId: repository.id,
            fingerprint,
          })
        return {
          ...initial,
          id: repository.id,
          name: repository.name,
          creationLogin,
        }
      })
    },
    updateSettings(
      ownerId: string,
      id: string,
      patch: {
        name?: string
        features?: RepositoryFeatures
        homepage?: string | null
        description?: string | null
        archived?: boolean
      },
      actor: string,
      version?: number,
      expectedVersion?: number,
    ) {
      return change(
        ownerId,
        id,
        version,
        async (transaction, current) => {
          if (patch.description !== undefined || patch.homepage !== undefined) {
            if (patch.description != null && patch.description.length > 512) return false
            if (!(await authorization(transaction, id, actor, current))?.access.canMaintain)
              return false
          }
          // An archived root must be reopened independently before any metadata write.
          const edit =
            patch.features !== undefined ||
            patch.name !== undefined ||
            patch.description !== undefined ||
            patch.homepage !== undefined
          const governanceVersion = nextGovernanceVersion(
            current,
            edit ? undefined : patch.archived,
          )
          if (governanceVersion === 'replay') return true
          if (governanceVersion === undefined) return false
          const name = patch.name ?? current.name
          const nameKey = name.toLowerCase()
          if (nameKey !== current.nameKey) {
            const reservation = nameRef(ownerId, nameKey)
            if ((await transaction.get(reservation)).exists) return false
            transaction.create(reservation, { repositoryId: id })
            transaction.set(previous(ownerId, current.nameKey), { repositoryId: id })
            transaction.delete(nameRef(ownerId, current.nameKey))
          }
          transaction.update(repositories.doc(id), {
            name,
            ...(patch.features && { features: { ...current.features, ...patch.features } }),
            ...(patch.homepage !== undefined && {
              homepage: patch.homepage ?? FieldValue.delete(),
            }),
            ...(patch.description !== undefined && {
              description: patch.description ?? FieldValue.delete(),
            }),
            ...(patch.archived !== undefined && { archived: patch.archived }),
            nameKey,
            governanceVersion,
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
      additionalSites?: Array<AdditionalSite>,
    ) {
      return change(
        ownerId,
        id,
        version,
        async (transaction, current) => {
          if (actor && !(await authorization(transaction, id, actor, current))?.access.canMaintain)
            return false
          const governanceVersion = nextGovernanceVersion(current)
          if (typeof governanceVersion !== 'number') return false
          if (current.archived) return false
          if (!address && (additionalSites ?? current.additionalSites)?.length) return false
          if (additionalSites !== undefined && expectedVersion === undefined) return false
          transaction.update(repositories.doc(id), {
            ...(additionalSites !== undefined && {
              additionalSites: additionalSites.length ? additionalSites : FieldValue.delete(),
            }),
            address: address ?? FieldValue.delete(),
            addressRadiusMeters: addressRadiusMeters ?? FieldValue.delete(),
            addressCenter: addressCenter ?? FieldValue.delete(),
            governanceVersion,
          })
          return true
        },
        expectedVersion,
      )
    },
    setVisibility: ((input, ownerVersion) =>
      change(input.ownerId, input.id, ownerVersion ?? undefined, (transaction, repository) =>
        Promise.try(() => {
          const visibility = changeRepositoryPublication(repository, input)
          if (visibility === 'replay') return true
          if (!visibility) return false
          transaction.update(repositories.doc(input.id), { visibility })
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
          return matchesRepositoryMove(current, intent, {
            sourceOwnerId: recorded.get('sourceOwnerId'),
            destinationOwnerId: recorded.get('destinationOwnerId'),
            destinationGeneration: recorded.get('destinationGeneration'),
            expectedVersion: recorded.get('expectedVersion'),
          })
        const transition = transferRepositoryOwnership(current, intent)
        if (!transition) return false
        const reservation = nameRef(destinationOwnerId, current.nameKey)
        if ((await transaction.get(reservation)).exists) return false
        const unlink = await prepareProjectRepositoryUnlink(scope, repositoryId)
        const affected = await affectedAccessScopes(scope, current, destinationOwnerId)
        const destinationGeneration = transition.ownerGeneration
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
        transaction.set(previous(sourceOwnerId, current.nameKey), { repositoryId })
        transaction.delete(nameRef(sourceOwnerId, current.nameKey))
        transaction.update(repositories.doc(repositoryId), transition)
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
      expectedAccessVersion: number | undefined,
      affectedMembers: ReadonlyArray<string>,
      actor: string,
    ) {
      return change(ownerId, id, version, async (transaction, repository) => {
        const facts = await withFirestoreTransactionScope(db, transaction, (scope) =>
          readAccountOwnership(ownerId, scope),
        )
        if (
          !facts ||
          facts.version !== version ||
          !effectiveRepositoryPermission(repository, actor, facts).canManageAccess
        )
          return false
        const current = disclosedTeams(actor, facts).find((team) => team.id === grant.id)
        if (!current || current.incarnation !== grant.incarnation) return false
        const update = changeRepositoryTeamGrant(repository, grant, action, expectedAccessVersion)
        if (update === 'replay') return true
        if (!update) return false
        transaction.update(repositories.doc(id), update)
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
          const history = db.collection('repositoryVersionControls').doc(id)
          const currentVersion = (await transaction.get(history)).data() as VersionState | undefined
          if (
            !(
              await transaction.get(
                repositories.doc(id).collection('repositoryPublications').limit(1),
              )
            ).empty
          )
            return false
          const checks = repositoryRetentionChecks(id, currentVersion)
          if (!checks) return false
          const sources = {
            run: repositories.doc(id).collection('actionRuns'),
            appointment: within('scheduleAppointments'),
            'calendar-entry': within('scheduleCalendarEntries'),
            issue: within('issues'),
            discussion: within('discussions'),
            wiki: within('wikiPages'),
            agreement: within('contracts'),
            activity: repositories.doc(id).collection('activityOwners'),
            label: within('labels'),
            milestone: within('milestones'),
          }
          for (const check of checks) {
            let query: Query = sources[check.kind]
            if (check.kind === 'label') query = query.where('deleted', '==', check.deleted)
            if (check.kind === 'milestone') query = query.where('state', 'in', check.states)
            if (!(await transaction.get(query.limit(1))).empty) return false
          }
          return withFirestoreTransactionScope(db, transaction, async (scope) => {
            const removeReferences = await prepareRepositoryRemoval(scope, id)
            if (!removeReferences) return false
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
            removeReferences()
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
            transaction.delete(previous(ownerId, current.nameKey))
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
    byName: (ownerId: string, key: string) => store.byName(tx(), ownerId, key),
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
        incarnation: String(repository.ownerGeneration),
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
