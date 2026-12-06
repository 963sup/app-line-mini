import { markWorkspaceAccessChange } from '../../../account/composition/persistence.server.ts'
import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { Repository } from '../../domain/repository.ts'
import type { SetVisibility } from '../../application/ports/out/set-visibility.ts'
import type { Transfer } from '../../application/ports/out/transfer-repository.ts'

export type RepositoryDocument = {
  ownerId: string
  name: string
  nameKey: string
  archived: boolean
  visibility?: { visible: boolean; version: number }
  teamReads?: { id: string; incarnation: string }[]
}
export type RepositoryScope = {
  repositoryId: string
  ownerId: string
  ownerVersion: number | null
  subject: string
}

type AccountDocument = {
  members: string[]
  directOwners: string[]
  repositoryBasePermission?: 'none' | 'read'
  teams?: { id: string; incarnation?: string; ownerAccountId: string; members: string[] }[]
}

export function firestoreRepositories(db: Firestore) {
  const repositories = db.collection('repositories')
  const names = db.collection('repositoryNames')
  const transfers = db.collection('repositoryTransfers')
  const accounts = db.collection('accounts')
  const users = db.collection('users')

  function nameRef(ownerId: string, nameKey: string) {
    const key = createHash('sha256')
      .update(JSON.stringify([ownerId, nameKey]))
      .digest('hex')
    return names.doc(key)
  }

  async function authorizedOwner(transaction: Transaction, ownerId: string, version?: number) {
    return version === undefined
      ? (await transaction.get(users.doc(ownerId))).exists
      : (await transaction.get(accounts.doc(ownerId))).get('version') === version
  }

  function canRead(repository: RepositoryDocument, subject: string, account?: AccountDocument) {
    if (repository.ownerId === subject) return true
    if (!account?.members.includes(subject)) return false
    if (account.directOwners.includes(subject) || account.repositoryBasePermission !== 'none')
      return true
    return (repository.teamReads ?? []).some((grant) =>
      account.teams?.some(
        (team) =>
          team.id === grant.id &&
          team.ownerAccountId === repository.ownerId &&
          (team.incarnation ?? team.id) === grant.incarnation &&
          team.members.includes(subject),
      ),
    )
  }

  async function read(id: string, transaction?: Transaction) {
    const ref = repositories.doc(id)
    return (transaction ? await transaction.get(ref) : await ref.get()).data() as
      RepositoryDocument | undefined
  }

  async function readable(
    id: string,
    subject: string,
    transaction: Transaction,
  ): Promise<RepositoryDocument | undefined> {
    const repository = await read(id, transaction)
    if (!repository) return undefined
    const account = repository.ownerId.startsWith('organization:')
      ? ((await transaction.get(accounts.doc(repository.ownerId))).data() as
          AccountDocument | undefined)
      : undefined
    return canRead(repository, subject, account) ? repository : undefined
  }

  function change(
    ownerId: string,
    id: string,
    version: number | undefined,
    write: (transaction: Transaction, current: RepositoryDocument) => Promise<boolean>,
  ) {
    return db.runTransaction(async (transaction) => {
      const current = await read(id, transaction)
      if (
        !current ||
        current.ownerId !== ownerId ||
        !(await authorizedOwner(transaction, ownerId, version))
      )
        return false
      return write(transaction, current)
    })
  }

  return {
    read,
    readable,
    async scope(transaction: Transaction, input: RepositoryScope) {
      const repository = await readable(input.repositoryId, input.subject, transaction)
      if (repository?.ownerId !== input.ownerId) return undefined
      if (
        input.ownerVersion !== null &&
        (await transaction.get(accounts.doc(input.ownerId))).get('version') !== input.ownerVersion
      )
        return undefined
      return repository
    },
    async publicSummary(ownerId: string, id: string) {
      const record = await read(id)
      return record?.ownerId === ownerId && record.visibility?.visible
        ? { title: record.name }
        : undefined
    },
    async readableOwner(id: string, subject: string) {
      return db.runTransaction(
        async (transaction) => (await readable(id, subject, transaction))?.ownerId,
        { readOnly: true },
      )
    },
    async list(ownerId: string, subject: string) {
      return db.runTransaction(
        async (transaction) => {
          const account = ownerId.startsWith('organization:')
            ? ((await transaction.get(accounts.doc(ownerId))).data() as AccountDocument | undefined)
            : undefined
          if (ownerId !== subject && !account?.members.includes(subject)) return []
          const results = await transaction.get(repositories.where('ownerId', '==', ownerId))
          return results.docs
            .flatMap((doc) => {
              const repository = doc.data() as RepositoryDocument
              return canRead(repository, subject, account)
                ? [
                    {
                      id: doc.id,
                      name: repository.name,
                      ...(repository.visibility && { visibility: repository.visibility }),
                      ...(repository.archived && { archived: true as const }),
                    },
                  ]
                : []
            })
            .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
        },
        { readOnly: true },
      )
    },
    create(repository: Repository, ownerVersion?: number) {
      const {
        id,
        name,
        owner: { id: ownerId },
      } = repository
      const nameKey = name.toLowerCase()
      const reference = repositories.doc(id)
      const reservation = nameRef(ownerId, nameKey)
      return db.runTransaction(async (transaction) => {
        const [record, reserved] = await transaction.getAll(reference, reservation)
        if (
          record.exists ||
          reserved.exists ||
          !(await authorizedOwner(transaction, ownerId, ownerVersion))
        )
          return false
        transaction.create(reference, {
          ownerId,
          name,
          nameKey,
          archived: false,
        } satisfies RepositoryDocument)
        transaction.create(reservation, { repositoryId: id })
        return true
      })
    },
    rename(ownerId: string, id: string, name: string, version?: number) {
      return change(ownerId, id, version, async (transaction, current) => {
        if (current.archived) return false
        const nameKey = name.toLowerCase()
        if (nameKey !== current.nameKey) {
          const reservation = nameRef(ownerId, nameKey)
          if ((await transaction.get(reservation)).exists) return false
          transaction.create(reservation, { repositoryId: id })
          transaction.delete(nameRef(ownerId, current.nameKey))
        }
        transaction.update(repositories.doc(id), { name, nameKey })
        return true
      })
    },
    setArchived(ownerId: string, id: string, archived: boolean, version?: number) {
      return change(ownerId, id, version, async (transaction) => {
        transaction.update(repositories.doc(id), { archived })
        return true
      })
    },
    setVisibility: ((input, ownerVersion) =>
      change(
        input.ownerId,
        input.id,
        ownerVersion ?? undefined,
        async (transaction, repository) => {
          const current = repository.visibility ?? { visible: false, version: 0 }
          if (input.visible && repository.archived) return false
          if (current.version === input.version + 1 && current.visible === input.visible)
            return true
          if (current.version !== input.version) return false
          transaction.update(repositories.doc(input.id), {
            visibility: { visible: input.visible, version: input.version + 1 },
          })
          return true
        },
      )) satisfies SetVisibility,
    transfer: ((intent, sourceVersion, destinationVersion) =>
      db.runTransaction(async (transaction) => {
        const { repositoryId, subject, requestId, sourceOwnerId, destinationOwnerId } = intent
        if (sourceOwnerId === destinationOwnerId) return false
        const id = createHash('sha256')
          .update(JSON.stringify([repositoryId, subject, requestId]))
          .digest('hex')
        const receipt = transfers.doc(id)
        const current = await read(repositoryId, transaction)
        if (
          !current ||
          current.archived ||
          !(await authorizedOwner(transaction, sourceOwnerId, sourceVersion ?? undefined)) ||
          !(await authorizedOwner(transaction, destinationOwnerId, destinationVersion ?? undefined))
        )
          return false
        const recorded = await transaction.get(receipt)
        if (recorded.exists)
          return (
            current.ownerId === destinationOwnerId &&
            recorded.get('sourceOwnerId') === sourceOwnerId &&
            recorded.get('destinationOwnerId') === destinationOwnerId
          )
        if (current.ownerId !== sourceOwnerId) return false
        const reservation = nameRef(destinationOwnerId, current.nameKey)
        if ((await transaction.get(reservation)).exists) return false
        const links = await transaction.get(
          db.collection('projectRepositoryLinks').where('repositoryId', '==', repositoryId),
        )
        transaction.create(receipt, { repositoryId, sourceOwnerId, destinationOwnerId })
        transaction.create(reservation, { repositoryId })
        transaction.delete(nameRef(sourceOwnerId, current.nameKey))
        transaction.update(repositories.doc(repositoryId), {
          ownerId: destinationOwnerId,
          teamReads: [],
          visibility: { visible: false, version: (current.visibility?.version ?? 0) + 1 },
        })
        for (const link of links.docs) transaction.delete(link.ref)
        return true
      })) satisfies Transfer,
    changeTeamRead(
      ownerId: string,
      id: string,
      version: number,
      grant: { id: string; incarnation: string },
      action: 'grant' | 'revoke',
    ) {
      return change(ownerId, id, version, async (transaction, repository) => {
        const previous = repository.teamReads ?? []
        const teamReads =
          action === 'grant'
            ? [...previous.filter((item) => item.id !== grant.id), grant]
            : previous.filter(
                (item) => item.id !== grant.id || item.incarnation !== grant.incarnation,
              )
        transaction.update(repositories.doc(id), { teamReads })
        markWorkspaceAccessChange(db, transaction, ownerId)
        return true
      })
    },
    remove(ownerId: string, id: string, version?: number) {
      return change(ownerId, id, version, async (transaction, current) => {
        const within = (source: string) => db.collection(source).where('repositoryId', '==', id)
        const dependencies = [
          ...[
            'issues',
            'documents',
            'documentRevisions',
            'contracts',
            'discussions',
            'wikiPages',
          ].map(within),
          repositories.doc(id).collection('attendanceOwners'),
          within('labels').where('deleted', '==', false),
          within('milestones').where('state', 'in', ['open', 'closed']),
        ]
        for (const query of dependencies) {
          if (!(await transaction.get(query.limit(1))).empty) return false
        }
        const remaining = await Promise.all([
          ...[
            'projectRepositoryLinks',
            'repositoryStars',
            'labels',
            'milestones',
            'repositoryTransfers',
          ].map((source) => transaction.get(within(source))),
          transaction.get(within('discussionCategories')),
        ])
        for (const category of remaining.at(-1)!.docs) {
          const key = createHash('sha256')
            .update(JSON.stringify([id, String(category.get('name')).toLowerCase()]))
            .digest('hex')
          transaction.delete(db.collection('discussionCategoryNames').doc(key))
        }
        for (const collection of remaining) {
          for (const record of collection.docs) transaction.delete(record.ref)
        }
        for (const counter of ['issueNumbers', 'milestoneNumbers', 'discussionNumbers']) {
          transaction.delete(db.collection(counter).doc(id))
        }
        transaction.delete(nameRef(ownerId, current.nameKey))
        transaction.delete(repositories.doc(id))
        return true
      })
    },
  }
}
