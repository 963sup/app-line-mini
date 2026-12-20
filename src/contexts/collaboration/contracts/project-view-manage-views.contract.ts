import { projectLayouts } from '../domain/project-tracking-project-view.entity.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

const target = {
  subject: resourceFieldSchema,
  projectId: resourceFieldSchema,
  viewId: v.pipe(resourceFieldSchema, v.regex(/^[a-z0-9-]{1,128}$/i, '無效視圖識別')),
}
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1, '無效視圖版本'))
const timelineField = v.nullable(v.pipe(v.string(), v.regex(/^[a-z0-9-]{1,128}$/i)))
export const roadmapSchema = v.object({
  startFieldId: timelineField,
  endFieldId: timelineField,
  iterationFieldId: timelineField,
})
export const viewFields = {
  roadmap: v.optional(v.nullable(roadmapSchema)),
  layout: v.optional(v.picklist(projectLayouts)),
  groupFieldId: v.optional(v.nullable(v.pipe(v.string(), v.regex(/^[a-z0-9-]{1,128}$/i)))),
  name: v.pipe(
    v.string(),
    v.maxLength(512, '視圖名稱過長'),
    v.trim(),
    v.nonEmpty('請輸入視圖名稱'),
    v.maxLength(128, '視圖名稱最多 128 字元'),
  ),
  filter: v.pipe(v.string(), v.maxLength(128, '視圖標題篩選最多 128 字元'), v.trim()),
  sort: v.picklist(['source', 'asc', 'desc'], '請選擇有效的排序'),
}

const output = v.object({
  status: v.picklist(['ok', 'conflict', 'forbidden', 'not-found', 'unauthenticated']),
})

const create = {
  operationId: 'project.view.create',
  input: v.object({ action: v.literal('create'), ...target, ...viewFields }),
} as const

const update = {
  operationId: 'project.view.update',
  input: v.object({ action: v.literal('update'), ...target, ...viewFields, version }),
} as const

const deleteView = {
  operationId: 'project.view.delete',
  input: v.object({ action: v.literal('delete'), ...target, version }),
} as const

export const manageViewsContract = {
  authentication: 'required',
  actions: { create, update, delete: deleteView },
  input: v.variant('action', [create.input, update.input, deleteView.input], '無效視圖操作'),
  output,
} as const
