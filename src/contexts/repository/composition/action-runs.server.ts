/** @publicHttpRoute /api/repository/action-runs */
import { withPrincipal } from '../../../composition/auth.server.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { jsonEndpoint, resourceFields } from '../../../integrations/http/operation.ts'
import { firestoreRepositories } from './persistence.server.ts'
import { repositoryWorkflows, findWorkflow, type AchievementRun } from '../contracts/index.ts'

export function readRuns({ request }: { request: Request }) {
  return jsonEndpoint(
    request,
    (value) => {
      const { repositoryId } = resourceFields(value, ['repositoryId'])
      const runId = new URL(request.url).searchParams.get('runId')
      if (repositoryId.includes('/') || (runId !== null && !/^[a-f0-9]{64}$/.test(runId)))
        throw new Error('無效的識別碼')
      const requested = new URL(request.url).searchParams.get('workflow')
      const workflow = findWorkflow(requested)?.id
      if (requested !== null && (!workflow || runId !== null))
        throw new Error('無效的 Workflow 篩選')
      return { repositoryId, runId, workflow }
    },
    (input) =>
      withPrincipal(request, input, ({ subject }, { repositoryId, runId, workflow }) => {
        const db = identityFirestore()
        return db.runTransaction(
          async (tx) => {
            if (!(await firestoreRepositories(db).readable(repositoryId, subject, tx)))
              return { status: 'not-found' }
            const ref = db.collection('repositories').doc(repositoryId).collection('actionRuns')
            const ids = workflow ? [workflow] : repositoryWorkflows.map(entry => entry.id)
            if (!ids.length) return runId ? { status: 'not-found' } : { status: 'ok', runs: [] }
            const list = ref.where('workflow', 'in', ids)
            const snapshots = runId
              ? [await tx.get(ref.doc(runId))]
              : (await tx.get(list.orderBy('trigger.occurredAt', 'desc').limit(50))).docs
            if (runId && (!snapshots[0]?.exists || !ids.includes(snapshots[0].get('workflow')))) return { status: 'not-found' }
            return { status: 'ok', runs: snapshots.map((doc) => doc.data() as AchievementRun) }
          },
          { readOnly: true },
        )
      }),
  )
}
