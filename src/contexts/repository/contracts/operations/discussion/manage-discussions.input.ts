import { resourceFields } from '../../../../../core/resource/input.ts'
import type { DiscussionCommand } from '../../../application/ports/out/discussion/manage-discussions.ts'
export function parseManageDiscussionsInput(
  input: unknown,
): DiscussionCommand & { subject: string; repositoryId: string } {
  const { subject, repositoryId, action } = resourceFields(input, [
    'subject',
    'repositoryId',
    'action',
  ])
  const scope = { subject, repositoryId }
  const id = (field: string) => {
    const value = resourceFields(input, [field])[field]
    if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value))
      throw new Error('無效資源識別')
    return value
  }
  const text = (field: string, max: number) => {
    const raw = input && typeof input === 'object' ? Reflect.get(input, field) : undefined
    const value = typeof raw === 'string' ? raw.trim() : ''
    if (!value || value.length > max) throw new Error('文字長度無效')
    return value
  }
  if (action === 'create-category') {
    const { format } = resourceFields(input, ['format'])
    if (format !== 'question' && format !== 'open') throw new Error('無效討論形式')
    return { ...scope, action, id: id('id'), name: text('name', 128), format }
  }
  if (action === 'start')
    return {
      ...scope,
      action,
      id: id('id'),
      categoryId: id('categoryId'),
      title: text('title', 256),
      body: text('body', 8192),
    }
  const discussionId = id('discussionId')
  if (action === 'create-issue') return { ...scope, action, discussionId, id: id('id') }
  if (action === 'comment')
    return {
      ...scope,
      action,
      discussionId,
      id: id('id'),
      body: text('body', 8192),
      ...(input && typeof input === 'object' && 'parentId' in input
        ? { parentId: id('parentId') }
        : {}),
    }
  if (
    !input ||
    typeof input !== 'object' ||
    !('version' in input) ||
    typeof input.version !== 'number' ||
    !Number.isSafeInteger(input.version) ||
    input.version < 1
  )
    throw new Error('無效討論版本')
  const version = input.version
  if (action === 'answer')
    return { ...scope, action, discussionId, version, commentId: id('commentId') }
  if (action === 'close' || action === 'reopen' || action === 'clear-answer')
    return { ...scope, action, discussionId, version }
  throw new Error('無效討論操作')
}
