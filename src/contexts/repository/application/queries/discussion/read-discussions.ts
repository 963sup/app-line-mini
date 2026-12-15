import type { DiscussionReader } from '../../ports/out/discussion/read-discussions.ts'

export async function readDiscussions(read: DiscussionReader, number?: number) {
  if (number !== undefined) {
    const detail = await read.detail(number)
    return detail ? ({ status: 'ok', detail } as const) : ({ status: 'not-found' } as const)
  }
  const [categories, discussions] = await Promise.all([read.categories(), read.list()])
  return { status: 'ok', categories, discussions } as const
}
