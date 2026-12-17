import { manageProjectForActor } from '../../../application/commands/project/manage-project.ts'
import { applyProjectEdit } from '../../../application/services/project/project-access.ts'
import { createDraftIssue } from '../../../application/commands/project-item/create-draft-issue.ts'
import {
  operateTaskForActor,
  preparePersonalTaskDraft,
} from '../../../application/commands/task/manage-project-task.ts'
import { readProjectDateDeadline } from '../../../application/queries/project/read-project-date-deadline.ts'
import { defaultStatusField } from '../../../domain/project-field/project-field.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { manageIssueItems } from '../../../application/commands/project-item/manage-issue-items.ts'

void test('Project 透過自己的收錄 ID 解除關聯', async () => {
  const store = {
    add(issueId: string) {
      return Promise.try(() => {
        assert.equal(issueId, 'source')
        return 'item'
      })
    },
    remove(itemId: string) {
      return Promise.resolve(itemId === 'item')
    },
  }
  const access = { canManage: true, items: store }
  assert.deepEqual(
    await manageIssueItems({ action: 'add', issueId: 'other' }, { ...access, canManage: false }),
    { status: 'forbidden' },
  )
  assert.deepEqual(await manageIssueItems({ action: 'add', issueId: 'source' }, access), {
    status: 'ok',
    itemId: 'item',
  })
  assert.equal(
    (await manageIssueItems({ action: 'remove', itemId: 'source' }, access)).status,
    'not-found',
  )
  assert.equal((await manageIssueItems({ action: 'remove', itemId: 'item' }, access)).status, 'ok')
})

void test('Project 寫入先擋主體不符、隱藏失效資格，並將觀察到的 Owner 版本交給同一寫入', async () => {
  const input = { projectId: 'p', subject: 'u', requestId: 'request', title: ' Draft ' }
  const calls: Array<string> = []
  const run = (subject: string, canManage?: boolean) =>
    applyProjectEdit(
      subject,
      input,
      {
        read: (id) => {
          calls.push(id)
          return Promise.resolve({ ownerId: 'o' })
        },
        access: (actor, id) => {
          calls.push(actor, id)
          return Promise.resolve(
            canManage === undefined ? undefined : { ownerId: id, ownerVersion: 3, canManage },
          )
        },
      },
      createDraftIssue,
      (owner) => (command) => {
        calls.push(owner.ownerId, String(owner.ownerVersion), command.title)
        return Promise.resolve('item')
      },
    )
  assert.deepEqual(await run('changed', true), { status: 'forbidden' })
  assert.deepEqual(calls, [])
  assert.deepEqual(await run('u'), { status: 'not-found' })
  assert.deepEqual(await run('u', false), { status: 'forbidden' })
  assert.deepEqual(await run('u', true), { status: 'ok', itemId: 'item' })
  assert.deepEqual(calls, ['p', 'u', 'o', 'p', 'u', 'o', 'p', 'u', 'o', 'o', '3', 'Draft'])
})

void test('期限揭露每次重驗 Owner、Issue 和 Done，拒絕後不加讀', async () => {
  const values = [{ fieldId: 'date', value: '2026-05-20', version: 1 }]
  let member = false,
    visible = false,
    reads = 0
  const read = () =>
    readProjectDateDeadline('item', 'date', {
      facts: () =>
        Promise.resolve({
          project: { ownerId: 'owner', number: 1 },
          created: { seconds: 10, nanoseconds: 4 },
          item: { kind: 'issue' as const, issueId: 'i', fieldValues: values },
          field: { id: 'date', name: 'Date', kind: 'date' as const, options: [] },
        }),
      access: () => Promise.resolve(member ? { ownerId: 'owner' } : undefined),
      issue: () => {
        reads++
        return Promise.resolve(visible ? { title: 'issue', closeReason: null } : undefined)
      },
      status: () => {
        reads++
        return Promise.resolve(defaultStatusField())
      },
    })
  assert.equal(await read(), undefined)
  assert.equal(reads, 0)
  member = true
  assert.equal(await read(), undefined)
  assert.equal(reads, 1)
  visible = true
  assert.deepEqual(await read(), {
    identity: '["owner",10,4]',
    ownerId: 'owner',
    title: 'issue · Date',
    dueOn: '2026-05-20',
    number: 1,
  })
  values.push({ fieldId: 'status', value: 'done', version: 1 })
  assert.equal(await read(), undefined)
  assert.equal(reads, 5)
})

void test('個人待辦移交先讀後寫，重送必須仍能讀取已轉正 Issue', async () => {
  const intent = { projectId: 'p', expectedTitle: 'task', expectedDate: null, dateFieldId: null }
  const task = { id: 'task', title: 'task' }
  let moved = false,
    visible = false,
    writes = 0
  const prepare = preparePersonalTaskDraft('owner', {
    project: () => Promise.resolve({ ownerId: 'owner' }),
    itemId: () => 'item',
    item: () => Promise.resolve(moved ? { kind: 'issue' as const, issueId: 'i' } : undefined),
    fields: () => Promise.resolve([defaultStatusField()]),
    create: (_p, _id, draft) => {
      writes++
      assert.equal(draft.fieldValues?.[0]?.value, 'todo')
    },
    issue: () => Promise.resolve(visible ? { title: 'issue' } : undefined),
  })
  const fresh = await prepare(task, intent)
  assert.ok(fresh?.commit)
  assert.equal(writes, 0)
  fresh.commit()
  moved = true
  const receipt = { ...task, movedTo: { ...intent, itemId: 'item' } }
  assert.equal(await prepare(receipt, intent), undefined)
  visible = true
  assert.deepEqual(await prepare(receipt, intent), { itemId: 'item' })
  assert.equal(writes, 1)
})

void test('直接與排程待辦在取得交易前拒絕失效的主體', async () => {
  const result = await operateTaskForActor(
    'new',
    { action: 'list', subject: 'old', ownerId: 'old' },
    () => assert.fail('must not run'),
    () => assert.fail('must not bind'),
  )
  assert.deepEqual(result, { status: 'forbidden' })
})

void test('容器命令分離 Owner 與生命週期版本，拒絕時不派送', async () => {
  const calls: Array<unknown> = []
  const store = {
    setClosed: (...args: Array<unknown>) => {
      calls.push(args)
      return Promise.resolve(true)
    },
    remove: () => assert.fail('unexpected delete'),
    rename: () => assert.fail('unexpected rename'),
  }
  const command = { subject: 'actor', id: 'p', action: 'close', expectedVersion: 7 } as const
  const owner = () => Promise.resolve({ id: 'org', version: 3 })
  assert.deepEqual(await manageProjectForActor('stale', command, owner, store), {
    status: 'forbidden',
  })
  assert.deepEqual(await manageProjectForActor('actor', command, owner, store), { status: 'ok' })
  assert.deepEqual(calls, [['org', 'p', true, 7, 3]])
})
