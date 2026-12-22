import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
  onlineManager,
} from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import { RepositoryScopeContext } from '../../src/interfaces/app/query/query-repository-scope.model.ts'
import {
  useFilePublication,
  useFileQuery,
} from '../../src/interfaces/app/features/resource/file/resource-file-operations.model.ts'

const publish = vi.hoisted(() => vi.fn())
vi.mock(
  '../../src/contexts/operations/adapters/inbound/functions/resource/information/file/write-file.functions',
  () => ({ run: publish }),
)
vi.mock(
  '../../src/contexts/operations/adapters/inbound/functions/resource/information/file/read-files.functions',
  () => ({ run: vi.fn() }),
)

const scope = { subject: 'reader', repositoryId: 'repo' }
const prefix = ['repository.files', 'reader', 'repo']
const list = [...prefix, null]
function observe<T>(client: QueryClient, useResult: () => T, generation?: string) {
  let result!: T
  function Reader() {
    result = useResult()
    return null
  }
  const value = generation ? { ...scope, ownerId: 'team', generation } : null
  renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(RepositoryScopeContext.Provider, { value }, createElement(Reader)),
    ),
  )
  return result
}

it('does not expose file titles or fixed versions retained after a rejected refresh', async () => {
  const client = new QueryClient()
  for (const fileId of [undefined, 'file']) {
    const queryKey = [...prefix, fileId ?? null]
    const previous = {
      status: 'ok',
      ...(fileId ? { revisions: [{ id: 'v1' }] } : { files: [{ title: 'private' }] }),
    }
    client.setQueryData(queryKey, previous)
    const read = () => useFileQuery(scope, fileId)
    expect(observe(client, read).data).toEqual(previous)
    const denied = Error('forbidden')
    await expect(
      client.fetchQuery({
        queryKey,
        queryFn: () => Promise.reject(denied),
      }),
    ).rejects.toBe(denied)
    expect(client.getQueryData(queryKey)).toEqual(previous)
    expect(observe(client, read).data).toBeUndefined()
  }
  client.clear()
})

it('isolates Repository generation changes from unscoped evidence pickers', () => {
  const client = new QueryClient()
  const read = () => useFileQuery(scope)
  client.setQueryData(list, { status: 'ok', files: [{ title: 'standalone' }] })
  expect(observe(client, read).data).toBeDefined()
  expect(observe(client, read, '1').data).toBeUndefined()
  const repositoryScope = { ...scope, ownerId: 'team', generation: '1' }
  client.setQueryData([...list, { repositoryScope }], {
    status: 'ok',
    files: [{ title: 'private' }],
  })
  expect(observe(client, read, '1').data).toBeDefined()
  expect(observe(client, read, '2').data).toBeUndefined()
  client.clear()
})

it('rechecks the original file list and history after an unknown result without replaying the upload', async () => {
  const client = new QueryClient()
  const keys = [
    list,
    [...prefix, 'file', { repositoryScope: { generation: '1' } }],
    ['repository.files', 'other', 'repo', null],
    ['repository.files', 'reader', 'other', null],
  ]
  keys.forEach((key) => client.setQueryData(key, 'before'))
  const mutation = observe(client, () => useFilePublication(scope), '1')
  publish.mockReset()
  const lost = Error('result unknown')
  publish.mockRejectedValueOnce(lost)
  const initial = onlineManager.isOnline()
  try {
    onlineManager.setOnline(false)
    const input = new FormData()
    input.set('requestId', 'intent')
    const pending = mutation.mutateAsync(input).catch((error: unknown) => error)
    const paused = client
      .getMutationCache()
      .getAll()
      .some((entry) => entry.state.isPaused)
    onlineManager.setOnline(true)
    await client.resumePausedMutations()
    expect(await pending).toBe(lost)
    expect(publish).toHaveBeenCalledTimes(1)
    expect(publish).toHaveBeenCalledWith({ data: input })
    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([
      true,
      true,
      false,
      false,
    ])
    expect(paused).toBe(false)
    expect(Object.fromEntries(input)).toEqual({
      expectedSubject: 'reader',
      repositoryId: 'repo',
      requestId: 'intent',
    })
  } finally {
    onlineManager.setOnline(initial)
    client.clear()
  }
})

it.each(['ok', 'conflict'] as const)(
  'rereads an observed history on %s without publishing a local version',
  async (status) => {
    const client = new QueryClient()
    const mutation = observe(client, () => useFilePublication(scope))
    const key = [...prefix, 'file']
    const result = { status }
    publish.mockReset().mockResolvedValueOnce(result)
    const history = vi.fn().mockResolvedValue({ version: 2 })
    client.setQueryData(key, { version: 1 })
    const observer = new QueryObserver(client, {
      queryKey: key,
      queryFn: history,
      staleTime: Infinity,
    })
    const stop = observer.subscribe(() => {})
    try {
      const answer = await mutation.mutateAsync(new FormData()).catch((error: unknown) => error)
      expect(answer).toEqual(status === 'ok' ? undefined : result)
      expect(history).toHaveBeenCalledTimes(1)
      expect(observer.getCurrentResult().data).toEqual({ version: 2 })
    } finally {
      stop()
      client.clear()
    }
  },
)
