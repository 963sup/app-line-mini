import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import {
  firestoreDocuments,
  firestoreRepositories,
} from '../../../repository/composition/persistence.server.ts'
import { registrationFingerprint, type Baseline } from '../../domain/contract.ts'
import type { ContractWriter } from '../../application/ports/out/write-contract.ts'
import type { ReadContracts } from '../../application/ports/out/read-contracts.ts'
import type { WriteIssueTrace } from '../../application/ports/out/manage-issue-traces.ts'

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
  const contracts = db.collection('contracts')
  const versions = db.collection('contractRevisions')
  const issues = db.collection('issues')
  const repositories = firestoreRepositories(db)
  const documents = firestoreDocuments(db)

  return {
    writer(scope: Scope): ContractWriter {
      return (intent, work) =>
        db.runTransaction(async (transaction) => {
          const repository = await repositories.scope(transaction, scope)
          const id = key(scope.repositoryId, scope.subject, intent.requestId)
          const ref = versions.doc(id)
          const recorded =
            repository && ((await transaction.get(ref)).data() as Revision | undefined)
          return work({
            id,
            async current(contractId) {
              if (!repository || repository.archived) return
              const contract = (await transaction.get(contracts.doc(contractId))).data() as Contract | undefined
              if (contract?.repositoryId !== scope.repositoryId) return
              return (await transaction.get(versions.doc(contract.revisionId))).data() as Revision | undefined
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
            async evidenceExists({ documentId, revisionId }) {
              return Boolean(
                repository &&
                (await documents.revision(transaction, scope.repositoryId, documentId, revisionId)),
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
              if (!(await repositories.readable(repositoryId, subject, transaction))) return []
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
                !(await repositories.readable(repositoryId, subject, transaction)) ||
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
                !(await repositories.readable(repositoryId, subject, transaction)) ||
                (await transaction.get(contract)).get('repositoryId') !== repositoryId
              )
                return []
              const edges = await transaction.get(contract.collection('issueTraces'))
              const entries = []
              for (const edge of edges.docs) {
                const { itemId, issueId } = edge.data() as { itemId: string; issueId: string }
                const row = await transaction.get(issues.doc(issueId))
                if (row.get('repositoryId') === repositoryId)
                  entries.push({
                    itemId,
                    issueId,
                    issueNumber: Number(row.get('number')),
                    title: String(row.get('title')),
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
          const repository = await repositories.scope(transaction, scope)
          if (!repository || repository.archived) return false
          const contract = contracts.doc(contractId)
          const current = (await transaction.get(contract)).data() as Contract | undefined
          if (current?.repositoryId !== scope.repositoryId) return false
          const found = (await transaction.get(versions.doc(current.revisionId))).data() as
            Revision | undefined
          if (!found?.baseline.items.some((item) => item.id === itemId)) return false
          const match = await transaction.get(
            issues
              .where('repositoryId', '==', scope.repositoryId)
              .where('number', '==', issueNumber)
              .limit(1),
          )
          const issue = match.docs[0]
          if (!issue) return false
          const edge = contract.collection('issueTraces').doc(key(itemId, issue.id))
          if (action === 'link') transaction.set(edge, { itemId, issueId: issue.id })
          else {
            if (!(await transaction.get(edge)).exists) return false
            transaction.delete(edge)
          }
          return true
        })
    },
  }
}
