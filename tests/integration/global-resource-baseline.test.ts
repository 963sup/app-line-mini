import assert from 'node:assert/strict'
import test from 'node:test'
import { Query, QuerySnapshot, Transaction } from 'firebase-admin/firestore'
import { listGlobalResources } from '../../src/bootstrap/operations/account/all/directory-page.server.ts'
import { firestoreInbox } from '../../src/bootstrap/dependencies/repository/firestore/inbox.server.ts'
import { firestoreProjects } from '../../src/bootstrap/dependencies/project/firestore/project.server.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import { firestoreRepositoryContentPage } from '../../src/bootstrap/dependencies/repository/firestore/resource-page.server.ts'
import { firestoreOwnership } from '../../src/infrastructure/persistence/account/firestore/ownership.server.ts'
import { firestoreTest } from '../support/firestore.ts'

void test(
  'Phase A/B 讀取基線',
  { skip: process.env.GLOBAL_RESOURCE_BASELINE !== '1' },
  async (t) => {
    const db = firestoreTest(t)
    const subject = 'viewer'
    const owners = ['organization:base', 'organization:sparse', 'organization:external']
    const sparse = owners[1]
    const batch = db.batch()
    for (const [i, owner] of owners.entries()) {
      batch.set(db.doc('accounts/' + owner), {
        directOwners: ['admin'],
        members: i < 2 ? ['admin', subject] : ['admin'],
        repositoryBasePermission: i === 0 ? 'read' : 'none',
        teams: [{ id: 'triage', ownerAccountId: owner, members: [subject] }],
        version: 1,
      })
      for (let n = 0; n < 100; n++) {
        const id = i + '-' + String(n).padStart(3, '0')
        batch.set(db.doc('repositories/' + id), {
          name: 'Repository ' + n,
          ownerId: owner,
          ...(i === 1 && n % 10 === 0
            ? { teamReads: [{ id: 'triage', incarnation: 'triage' }] }
            : {}),
          ...(i === 2 && n % 20 === 0 ? { directReaders: [subject] } : {}),
        })
        if (n % 10 !== 0) continue
        batch.set(db.doc('projects/' + id), {
          ownerId: owner,
          number: n + 1,
          title: 'Project ' + n,
        })
        for (let j = 0; j < 2; j++) {
          const issueId = id + '-' + j
          batch.set(db.doc('issues/' + issueId), {
            repositoryId: id,
            number: j + 1,
            title: 'Issue ' + j,
            assigneeId: subject,
          })
          batch.set(db.doc('notificationThreads/' + issueId), {
            recipientId: subject,
            repositoryId: id,
            issueId,
            version: 1,
            occurredAt: i * 100 + n + j,
            read: false,
            saved: false,
            done: false,
            subscribed: true,
          })
        }
        batch.set(db.doc('discussions/' + id), { repositoryId: id, number: 1, title: 'Discussion' })
      }
    }
    await batch.commit()

    const counts = () => ({
      documents: 0,
      queryRows: 0,
      queryCalls: 0,
      pointReads: 0,
      sourceCalls: 0,
    })
    let counters = counts()
    const queryGet = Object.getOwnPropertyDescriptor(Query.prototype, 'get')!.value
    const transactionGet = Object.getOwnPropertyDescriptor(Transaction.prototype, 'get')!.value
    const transactionGetAll = Object.getOwnPropertyDescriptor(
      Transaction.prototype,
      'getAll',
    )!.value
    function count(result: unknown) {
      if (result instanceof QuerySnapshot) {
        counters.documents += result.size
        counters.queryRows += result.size
        counters.queryCalls++
      } else {
        counters.documents++
        counters.pointReads++
      }
      return result
    }
    t.mock.method(Query.prototype, 'get', async function (this: Query) {
      return count(await queryGet.call(this))
    })
    t.mock.method(
      Transaction.prototype,
      'get',
      async function (this: Transaction, ...args: Array<unknown>) {
        return count(await Reflect.apply(transactionGet, this, args))
      },
    )
    t.mock.method(
      Transaction.prototype,
      'getAll',
      async function (this: Transaction, ...args: Array<unknown>) {
        const result = await Reflect.apply(transactionGetAll, this, args)
        assert.ok(Array.isArray(result))
        counters.documents += result.length
        counters.pointReads += result.length
        return result
      },
    )

    const repositories = firestoreRepositories(db)
    const projects = firestoreProjects(db)
    const memberships = firestoreOwnership(db)
    const inbox = firestoreInbox(db, subject)
    const list = (kind: 'repository' | 'project' | 'issue' | 'discussion', ownerId?: string) =>
      listGlobalResources(
        { kind, subject, ownerId, assigned: kind === 'issue' || undefined },
        {
          memberships: memberships.memberships.bind(memberships),
          directlyGrantedRepositories: repositories.listDirectlyAccessible.bind(repositories),
          repositories: async (...args) => {
            counters.sourceCalls++
            return repositories.summaryPage(...args)
          },
          projects: async (owner, actor, page) => {
            counters.sourceCalls++
            return projects.summaries(owner, actor, page)
          },
          content: async (input) => {
            counters.sourceCalls++
            return firestoreRepositoryContentPage(db, input)
          },
          onUnavailable: (error) => {
            throw error
          },
        },
      ).then((result) => {
        assert.equal(result.status, 'ok')
        assert.ok(result.items.length <= 20)
        assert.ok(counters.sourceCalls <= 8)
        return {
          rows: result.items.length,
          coverage: result.coverage,
          more: Boolean(result.nextCursor),
        }
      })
    const readInbox = async (unread?: true) => {
      const result = await inbox.read({ unread })
      return { rows: result.notices.length, more: Boolean(result.nextCursor) }
    }
    const scenarios = {
      repositories: () => list('repository'),
      'repositories-sparse': () => list('repository', sparse),
      projects: () => list('project'),
      issues: () => list('issue'),
      discussions: () => list('discussion'),
      'saved-view-replay': () => list('issue', sparse),
      inbox: () => readInbox(),
      'dashboard-unread': () => readInbox(true),
    }
    async function measure(phase: string, rounds: number) {
      for (const [scenario, run] of Object.entries(scenarios)) {
        const times: Array<number> = []
        let result
        const maximum = counts()
        for (let i = 0; i < rounds; i++) {
          counters = counts()
          const start = performance.now()
          result = await run()
          times.push(performance.now() - start)
          for (const name of Object.keys(maximum) as Array<keyof typeof maximum>)
            maximum[name] = Math.max(maximum[name], counters[name])
        }
        times.sort((a, b) => a - b)
        if (phase === 'repeat-server' && scenario === 'repositories-sparse')
          assert.ok(
            maximum.documents <= 12,
            'sparse grants must avoid scanning the owner directory',
          )
        if (phase === 'repeat-server' && scenario === 'saved-view-replay')
          assert.ok(maximum.documents <= 40, 'saved views must reuse the bounded source query')
        if (scenario === 'inbox' || scenario === 'dashboard-unread') {
          assert.equal(result?.rows, phase === 'revoked' ? 20 : 40)
          assert.equal(result.more, false)
          assert.ok(
            maximum.documents <= (phase === 'revoked' ? 115 : 135),
            'repository authorization must precede Issue reads',
          )
        }
        t.diagnostic(
          JSON.stringify({
            scenario,
            phase,
            rounds,
            ...maximum,
            ...result,
            p50ms: Math.round(times[Math.ceil(times.length * 0.5) - 1]),
            p95ms: Math.round(times[Math.ceil(times.length * 0.95) - 1]),
            amplification: result?.rows ? +(maximum.documents / result.rows).toFixed(2) : null,
          }),
        )
      }
    }

    await measure('first', 1)
    await measure('repeat-server', 12)
    await db.doc('accounts/' + sparse).update({ members: ['admin'], version: 2 })
    assert.equal((await list('repository', sparse)).rows, 0)
    counters = counts()
    assert.equal((await list('issue', sparse)).rows, 0)
    await measure('revoked', 12)
    try {
      const { metrics } = await db
        .collection('repositories')
        .where('ownerId', '==', sparse)
        .limit(21)
        .explain({ analyze: true })
      t.diagnostic(JSON.stringify({ representativeExplain: metrics }))
    } catch (error) {
      t.diagnostic(JSON.stringify({ explainUnavailable: String(error) }))
    }
  },
)
