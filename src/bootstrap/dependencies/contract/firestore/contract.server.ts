import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  readRepositoryWriteState,
  readRepositorySummary,
  readIssueSource,
  findRepositoryIssueId,
  repositoryFileRevisionExists,
} from '../../../operations/repository/collaboration.server.ts'
import { contractRecords } from '../../../../infrastructure/persistence/contract/firestore/contract-records.server.ts'
import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import { registrationFingerprint } from '../../../../contexts/contract/contracts/persistence.ts'
import { type Baseline } from '../../../../contexts/contract/contracts/persistence.ts'
import type { ContractWriter } from '../../../../contexts/contract/contracts/persistence.ts'
import type { ReadContracts } from '../../../../contexts/contract/contracts/persistence.ts'
import type { WriteIssueTrace } from '../../../../contexts/contract/contracts/persistence.ts'

type Scope = { repositoryId: string; ownerId: string; ownerVersion: number | null; subject: string }
type Contract = {
  repositoryId: string
  title: string
  version: number
  state: Baseline['state']
  revisionId: string
}
type Revision = { contractId: string; version: number; baseline: Baseline; fingerprint: string }
const key = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

export function firestoreContracts(db: Firestore) {
  const contracts = contractRecords(db)
  const versions = db.collection('contractRevisions')

  return {
    writer(scope: Scope): ContractWriter {
      return (intent, work) =>
        db.runTransaction(async (transaction) => {
          const repository = await withFirestoreTransactionScope(db, transaction, (atomic) =>
            readRepositoryWriteState(atomic, scope),
          )
          const id = key(scope.repositoryId, scope.subject, intent.requestId)
          const ref = versions.doc(id)
          const recorded =
            repository && ((await transaction.get(ref)).data() as Revision | undefined)
          return work({
            id,
            async current(contractId) {
              if (!repository || repository.archived) return
              const contract = (await transaction.get(contracts.doc(contractId))).data() as
                Contract | undefined
              if (contract?.repositoryId !== scope.repositoryId) return
              return (await transaction.get(versions.doc(contract.revisionId))).data() as
                Revision | undefined
            },
            async prior() {
              return (
                recorded && {
                  contractId: recorded.contractId,
                  version: recorded.version,
                  fingerprint: recorded.fingerprint,
                }
              )
            },
            async evidenceExists({ fileId, revisionId }) {
              return Boolean(
                repository &&
                (await withFirestoreTransactionScope(db, transaction, (atomic) =>
                  repositoryFileRevisionExists(atomic, scope.repositoryId, fileId, revisionId),
                )),
              )
            },
            async append(contractId, version, baseline) {
              if (!repository || repository.archived || recorded) return false
              const contract = contracts.doc(contractId)
              const current = (await transaction.get(contract)).data() as Contract | undefined
              if (
                (current?.version ?? 0) + 1 !== version ||
                (current && current.repositoryId !== scope.repositoryId)
              )
                return false
              transaction.create(ref, {
                contractId,
                version,
                baseline,
                fingerprint: registrationFingerprint(intent),
              } satisfies Revision)
              transaction.set(contract, {
                repositoryId: scope.repositoryId,
                version,
                title: baseline.title,
                state: baseline.state,
                revisionId: id,
              } satisfies Contract)
              return true
            },
          })
        })
    },
    reader(repositoryId: string, subject: string): ReadContracts {
      return {
        list: () =>
          db.runTransaction(
            async (transaction) => {
              if (
                !(await withFirestoreTransactionScope(db, transaction, (atomic) =>
                  readRepositorySummary(atomic, repositoryId, subject),
                ))
              )
                return []
              const found = await transaction.get(
                contracts.where('repositoryId', '==', repositoryId),
              )
              return found.docs.map((doc) => {
                const { title, version, state } = doc.data() as Contract
                return { id: doc.id, title, version, state }
              })
            },
            { readOnly: true },
          ),
        history: (contractId) =>
          db.runTransaction(
            async (transaction) => {
              if (
                !(await withFirestoreTransactionScope(db, transaction, (atomic) =>
                  readRepositorySummary(atomic, repositoryId, subject),
                )) ||
                (await transaction.get(contracts.doc(contractId))).get('repositoryId') !==
                  repositoryId
              )
                return []
              const found = await transaction.get(versions.where('contractId', '==', contractId))
              return found.docs
                .map((doc) => {
                  const { version, baseline } = doc.data() as Revision
                  return { version, baseline }
                })
                .sort((a, b) => b.version - a.version)
            },
            { readOnly: true },
          ),
        traces: (contractId) =>
          db.runTransaction(
            async (transaction) => {
              const contract = contracts.doc(contractId)
              if (
                !(await withFirestoreTransactionScope(db, transaction, (atomic) =>
                  readRepositorySummary(atomic, repositoryId, subject),
                )) ||
                (await transaction.get(contract)).get('repositoryId') !== repositoryId
              )
                return []
              const edges = await transaction.get(contract.collection('issueTraces'))
              const entries = []
              for (const edge of edges.docs) {
                const { itemId, issueId } = edge.data() as { itemId: string; issueId: string }
                const issue = await withFirestoreTransactionScope(db, transaction, (atomic) =>
                  readIssueSource(atomic, issueId),
                )
                if (issue?.repositoryId === repositoryId)
                  entries.push({
                    itemId,
                    issueId,
                    issueNumber: issue.number,
                    title: issue.title,
                  })
              }
              return entries.sort(
                (a, b) => a.itemId.localeCompare(b.itemId) || a.issueNumber - b.issueNumber,
              )
            },
            { readOnly: true },
          ),
      }
    },
    traceWriter(scope: Scope): WriteIssueTrace {
      return ({ contractId, itemId, issueNumber, action }) =>
        db.runTransaction(async (transaction) => {
          const repository = await withFirestoreTransactionScope(db, transaction, (atomic) =>
            readRepositoryWriteState(atomic, scope),
          )
          if (!repository || repository.archived) return false
          const contract = contracts.doc(contractId)
          const current = (await transaction.get(contract)).data() as Contract | undefined
          if (current?.repositoryId !== scope.repositoryId) return false
          const found = (await transaction.get(versions.doc(current.revisionId))).data() as
            Revision | undefined
          if (!found?.baseline.items.some((item) => item.id === itemId)) return false
          const issueId = await withFirestoreTransactionScope(db, transaction, (atomic) =>
            findRepositoryIssueId(atomic, scope.repositoryId, issueNumber),
          )
          if (!issueId) return false
          const edge = contract.collection('issueTraces').doc(key(itemId, issueId))
          if (action === 'link') transaction.set(edge, { itemId, issueId })
          else {
            if (!(await transaction.get(edge)).exists) return false
            transaction.delete(edge)
          }
          return true
        })
    },
  }
}
