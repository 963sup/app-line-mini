import { manageDraft } from '../../../application/commands/project-item/manage-draft.ts'
import { reviseDraft } from '../../../domain/project-item/project-item.ts'
import { applyDraftConversion } from '../../../application/commands/project-item/convert-draft-issue.ts'
import { resolveProjectItems } from '../../../application/queries/project/list-my-projects.ts'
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

void test('轉正重送須同 Owner、同庫與同 Issue，失敗不可執行後續寫入', async () => {
  const calls: Array<string> = []
  const destination = { repositoryId: 'r', ownerId: 'owner' }
  const issue = { kind: 'issue', issueId: 'i' } as const
  const draft = { kind: 'draft', title: 'draft', archived: true } as const
  const ports = {
    repository: () => {
      calls.push('repository')
      return Promise.resolve({ ownerId: 'owner' })
    },
    issue: () => {
      calls.push('issue')
      return Promise.resolve({ repositoryId: 'r' })
    },
    linked: () => {
      calls.push('link')
      return Promise.resolve(false)
    },
    create: () => {
      calls.push('create')
      return Promise.resolve(true)
    },
    attach: (item: unknown) => {
      assert.deepEqual(item, { ...issue, archived: true })
      calls.push('attach')
    },
  }
  assert.equal(await applyDraftConversion(issue, 'other', destination, ports), false)
  assert.deepEqual(calls, [])
  assert.equal(
    await applyDraftConversion(issue, 'i', { ...destination, ownerId: 'moved' }, ports),
    false,
  )
  assert.deepEqual(calls.splice(0), ['repository'])
  assert.equal(
    await applyDraftConversion(issue, 'i', { ...destination, repositoryId: 's' }, ports),
    false,
  )
  assert.deepEqual(calls.splice(0), ['repository', 'issue'])
  assert.equal(await applyDraftConversion(issue, 'i', destination, ports), true)
  assert.deepEqual(calls.splice(0), ['repository', 'issue'])
  assert.equal(
    await applyDraftConversion(draft, 'i', destination, {
      ...ports,
      linked: () => Promise.resolve(true),
    }),
    false,
  )
  assert.deepEqual(calls, [])
  assert.equal(
    await applyDraftConversion(draft, 'i', destination, {
      ...ports,
      create: () => Promise.resolve(false),
    }),
    false,
  )
  assert.deepEqual(calls.splice(0), ['link'])
  assert.equal(await applyDraftConversion(draft, 'i', destination, ports), true)
  assert.deepEqual(calls, ['link', 'create', 'attach'])
})

void test('分頁收錄依來源資格投影，關係圖只涵蓋未封存且可讀的 Issue', async () => {
  const issue = (id: string, archived = false) => ({
    id,
    item: { kind: 'issue' as const, issueId: id, archived },
  })
  async function* pages() {
    yield await Promise.resolve([issue('a'), issue('hidden'), issue('archived', true)])
    yield [
      issue('b'),
      { id: 'gone', item: { kind: 'draft' as const, title: '', deleted: true as const } },
    ]
  }
  const calls: Array<unknown> = []
  const ports = {
    graphLimit: 2,
    visible: (ids: ReadonlyArray<string>, projection: 'graph' | 'project') => {
      calls.push([projection, ids])
      return Promise.resolve(
        new Map(
          ids
            .filter((id) => id !== 'hidden')
            .map((id) => [
              id,
              {
                title: id,
                repositoryId: id,
                repositoryName: id,
                ownerId: 'owner',
                number: 1,
                closeReason: null,
                graph: { open: true, outgoing: [], evidence: [] },
              },
            ]),
        ),
      )
    },
  }
  const result = await resolveProjectItems(pages(), [], true, ports)
  assert.deepEqual(calls.splice(0), [
    ['project', ['a', 'hidden', 'archived']],
    ['project', ['b']],
    ['graph', ['a', 'b']],
  ])
  assert.deepEqual(
    result.items.map((row) => [row.id, 'graph' in row]),
    [
      ['a', true],
      ['b', true],
    ],
  )
  assert.deepEqual(
    result.archivedItems.map((row) => [row.id, 'graph' in row]),
    [['archived', false]],
  )
  const limited = await resolveProjectItems(pages(), [], true, { ...ports, graphLimit: 1 })
  assert.equal(calls.length, 2)
  assert.ok(limited.items.every((row) => !('graph' in row)))
})

void test('草稿編輯邊界與領域重驗一致，拒絕超長內容且不派送', async () => {
  const command = {
    action: 'edit',
    projectId: 'p',
    itemId: 'i',
    expectedVersion: 0,
    title: ' ' + 'a'.repeat(512) + ' ',
    body: 'b'.repeat(8192),
  } as const
  const draft = { kind: 'draft', title: 'old' } as const
  assert.equal(reviseDraft(draft, command), undefined)
  assert.equal(
    (
      await manageDraft(command, true, (change) => {
        assert.ok(change.action === 'edit')
        assert.equal(change.title, command.title.trim())
        return Promise.resolve(!!reviseDraft(draft, change))
      })
    ).status,
    'ok',
  )
  const invalid = { ...command, title: 'valid', body: command.body + 'x' }
  assert.equal(reviseDraft(draft, invalid), undefined)
  assert.equal(
    (await manageDraft(invalid, true, () => assert.fail('unexpected write'))).status,
    'conflict',
  )
})
