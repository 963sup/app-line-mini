import * as v from 'valibot'
import { commentReactionKind } from '../comment-reaction-schema.ts'
import { resourceFields } from '../../../../../../core/resource/input.ts'
import type { DiscussionCommand } from '../../../application/ports/out/discussion/manage-discussions.ts'
/** 驗證具名討論意圖及單筆留言的預期版本。 */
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
    if (format !== 'question' && format !== 'open' && format !== 'announcement')
      throw new Error('無效討論形式')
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
  if (action === 'add-reaction' || action === 'remove-reaction') {
    return {
      ...scope,
      action,
      discussionId,
      commentId: id('commentId'),
      reaction: v.parse(commentReactionKind, Reflect.get(Object(input), 'reaction')),
    }
  }
  if (action === 'edit-comment' || action === 'delete-comment' || action === 'moderate-comment') {
    const expectedVersion =
      input && typeof input === 'object' ? Reflect.get(input, 'expectedVersion') : undefined
    if (
      typeof expectedVersion !== 'number' ||
      !Number.isSafeInteger(expectedVersion) ||
      expectedVersion < 1
    )
      throw new Error('無效留言版本')
    const target = { ...scope, discussionId, commentId: id('commentId'), expectedVersion }
    return action === 'edit-comment'
      ? { ...target, action, body: text('body', 8192) }
      : { ...target, action }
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
  if (action === 'revise-announcement')
    return {
      ...scope,
      action,
      discussionId,
      version,
      title: text('title', 256),
      body: text('body', 8192),
    }
  if (action === 'withdraw-announcement') return { ...scope, action, discussionId, version }
  if (action === 'answer')
    return { ...scope, action, discussionId, version, commentId: id('commentId') }
  if (action === 'close' || action === 'reopen' || action === 'clear-answer')
    return { ...scope, action, discussionId, version }
  throw new Error('無效討論操作')
}
