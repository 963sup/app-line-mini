import { changeProjectLifecycle, changeProjectVisibility } from '../../domain/project/project.ts'
import {
  planItemEdit,
  replaysDraftCreation,
  reviseDraft,
  taskDraftFields,
} from '../../domain/project-item/project-item.ts'
import { planProjectView, viewUsesField } from '../../domain/project-view/project-view.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  changeFieldDefinition,
  defaultStatusField,
  mayDefineProjectField,
  replaceFieldValue,
  replaysFieldCreation,
} from '../../domain/project-field/project-field.ts'

void test('初始專案與草稿沒有可重送的前版，移交保留其他欄位的預設值', () => {
  assert.equal(changeProjectVisibility(undefined, false, -1), undefined)
  const draft = { kind: 'draft', title: 'original' } as const
  assert.equal(
    reviseDraft(draft, { action: 'edit', title: 'original', body: '', expectedVersion: -1 }),
    undefined,
  )
  const field = { ...defaultStatusField(), version: 0 }
  assert.equal(
    changeFieldDefinition(field, {
      action: 'update',
      name: field.name,
      options: field.options,
      expectedVersion: -1,
    }),
    undefined,
  )
  assert.deepEqual(
    taskDraftFields(
      [
        { ...field, defaultOptionId: 'done' },
        {
          id: 'priority',
          kind: 'single-select',
          name: 'Priority',
          options: [{ id: 'low', name: 'Low' }],
          defaultOptionId: 'low',
        },
      ],
      { projectId: 'p', expectedTitle: 'original', expectedDate: null, dateFieldId: null },
    ),
    [
      { fieldId: 'status', value: 'todo', version: 1 },
      { fieldId: 'priority', value: 'low', version: 1 },
    ],
  )
})

void test('最後一版可原樣重送，但不能再更新或退役', () => {
  const expectedVersion = Number.MAX_SAFE_INTEGER
  const current = { ...defaultStatusField(), version: expectedVersion }
  const update = {
    action: 'update',
    name: current.name,
    options: current.options,
    expectedVersion,
  } as const
  assert.equal(changeFieldDefinition(current, update), current)
  assert.equal(
    changeFieldDefinition(current, { ...update, expectedVersion: expectedVersion - 1 }),
    current,
  )
  assert.equal(changeFieldDefinition(current, { ...update, name: 'changed' }), undefined)
  assert.equal(changeFieldDefinition(current, { action: 'delete', expectedVersion }), undefined)
})

void test('生命週期舊版衝突，公開設定只接受相同結果的立即重送', () => {
  const closed = changeProjectLifecycle(undefined, true, 0)
  assert.deepEqual(closed, { closed: true, version: 1 })
  assert.equal(changeProjectLifecycle(closed, true, 0), undefined)
  assert.equal(changeProjectLifecycle(closed, false, 0), undefined)
  assert.deepEqual(changeProjectLifecycle(closed, false, 1), { closed: false, version: 2 })
  const visible = changeProjectVisibility(undefined, true, 0)
  assert.ok(visible)
  assert.equal(changeProjectVisibility(visible, true, 0), visible)
  assert.equal(changeProjectVisibility(visible, false, 0), undefined)
})

void test('草稿刪除保留收據，舊更新及不同內容不能復活草稿', () => {
  const edit = { action: 'edit', title: 'changed', body: 'b', expectedVersion: 0 } as const
  const next = reviseDraft({ kind: 'draft', title: 'draft' }, edit)
  assert.ok(next)
  assert.equal(reviseDraft(next, edit), next)
  assert.equal(reviseDraft(next, { ...edit, title: 'other' }), undefined)
  const del = { action: 'delete', expectedVersion: 1 } as const
  const receipt = reviseDraft(next, del)
  assert.deepEqual(receipt, { kind: 'draft', title: '', deleted: true, contentVersion: 2 })
  assert.equal(reviseDraft(receipt, del), receipt)
  assert.equal(reviseDraft(receipt, { ...edit, expectedVersion: 2 }), undefined)
})

void test('欄位名稱與狀態角色唯一，清除後的版本拒絕延遲寫回', () => {
  const field = defaultStatusField()
  assert.equal(mayDefineProjectField([field], { ...field, name: 'other' }), false)
  assert.equal(mayDefineProjectField([field], { ...field, name: 'STATUS', role: undefined }), false)
  assert.equal(mayDefineProjectField([field], field, field.id), true)
  assert.equal(replaysFieldCreation(field, field), true)
  assert.equal(replaysFieldCreation({ ...field, retired: true }, field), false)
  const clear = { fieldId: 'status', value: null, expectedVersion: 0 }
  const values = replaceFieldValue([], clear)
  assert.ok(values)
  assert.equal(replaceFieldValue(values, clear), values)
  assert.equal(replaceFieldValue(values, { ...clear, value: 'todo' }), undefined)
})

void test('視圖欄位取決於最終 Layout，拒絕混用週期與日期', () => {
  const create = {
    action: 'create',
    name: 'board',
    layout: 'board',
    filter: '',
    sort: 'asc',
  } as const
  assert.equal(planProjectView(undefined, create), undefined)
  const intent = { ...create, groupFieldId: 'status' }
  const plan = planProjectView(undefined, intent)
  assert.ok(plan?.action === 'create')
  assert.deepEqual(plan.fields, [{ id: 'status', kinds: ['single-select', 'iteration'] }])
  assert.equal(viewUsesField(plan.data, 'status'), true)
  assert.equal(viewUsesField({ ...plan.data, retired: true }, 'status'), false)
  assert.equal(planProjectView(plan.data, intent)?.action, 'replay')
  assert.equal(planProjectView(plan.data, { ...intent, name: 'other' }), undefined)
  assert.equal(
    planProjectView(undefined, {
      ...create,
      layout: 'roadmap',
      roadmap: { startFieldId: 'date', endFieldId: null, iterationFieldId: 'iteration' },
    }),
    undefined,
  )
})

void test('草稿收據只比對原請求及仍在的 Item，轉正、改名不改寫請求', () => {
  assert.equal(replaysDraftCreation('original', 'other', { kind: 'draft', title: 'other' }), false)
  assert.equal(
    replaysDraftCreation('original', 'original', { kind: 'draft', title: 'edited' }),
    true,
  )
  assert.equal(replaysDraftCreation('original', 'original', { kind: 'issue', issueId: 'i' }), true)
  assert.equal(
    replaysDraftCreation('original', 'original', { kind: 'draft', title: '', deleted: true }),
    false,
  )
  assert.equal(replaysDraftCreation('original', 'original', undefined), false)
})

void test('收錄欄位重送及封存仍需重驗原 Issue，草稿墓碑不可變更', () => {
  const field = defaultStatusField()
  const command = { field, fieldId: 'status', value: 'done', expectedVersion: 0 }
  const item = { kind: 'issue', issueId: 'source' } as const
  const fieldValues = [{ fieldId: 'status', value: 'done', version: 1 }]
  assert.deepEqual(planItemEdit(item, command), { issueId: 'source', patch: { fieldValues } })
  assert.deepEqual(planItemEdit({ ...item, fieldValues }, command), {
    issueId: 'source',
    patch: undefined,
  })
  assert.deepEqual(planItemEdit(item, { archived: true }), {
    issueId: 'source',
    patch: { archived: true },
  })
  assert.equal(planItemEdit({ ...item, issueId: '' }, command), undefined)
  assert.equal(planItemEdit(item, { ...command, fieldId: 'another' }), undefined)
  assert.equal(planItemEdit(item, { ...command, field: { ...field, retired: true } }), undefined)
  assert.equal(
    planItemEdit({ kind: 'draft', title: '', deleted: true }, { archived: false }),
    undefined,
  )
  assert.equal(replaysFieldCreation({ ...field, id: 'other' }, field), false)
})
