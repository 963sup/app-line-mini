import { expect, it, vi } from 'vitest'
import { readVisibleAnnouncementFeed } from '../../src/contexts/collaboration/application/repository-read-announcement-feed.query.ts'
import { acknowledgeAnnouncement } from '../../src/contexts/collaboration/application/repository-manage-announcement.command.ts'
import { markVisibleAnnouncementRead } from '../../src/contexts/communication/application/notification-mark-announcement-read.command.ts'
import type { Announcement } from '../../src/contexts/collaboration/domain/repository-content-announcement.aggregate.ts'

const target = { ownerId: 'owner', repositoryId: 'repo', id: 'post' }
const record: Announcement = {
  id: target.id,
  title: 'Report',
  body: 'Annual',
  state: 'published',
  version: 2,
}

it('discloses one current publication and marks only its live generation and version', async () => {
  let current: Announcement | null = record
  const repository = { ownerId: target.ownerId, ownerGeneration: 4, archived: false }
  const store = vi.fn(() => ({ read: () => Promise.resolve(current) }))
  const ports = { repository: () => Promise.resolve(repository), store }
  const feed = () => readVisibleAnnouncementFeed([target, target], ports)
  const mark = vi.fn()
  const acknowledge = (version: number) =>
    acknowledgeAnnouncement({ ...target, version }, ports, (requested, read, generation) =>
      markVisibleAnnouncementRead(requested, read, {
        read: () => Promise.resolve(undefined),
        mark: (v) => mark(generation, v),
      }),
    )
  expect(await feed()).toEqual({ status: 'ok', entries: [{ ...target, record }] })
  expect(store).toHaveBeenCalledOnce()
  expect(await acknowledge(1)).toEqual({ status: 'conflict' })
  expect(mark).not.toHaveBeenCalled()
  expect(await acknowledge(2)).toEqual({ status: 'ok' })
  expect(mark).toHaveBeenCalledExactlyOnceWith(4, 2)
  current = { ...record, state: 'withdrawn', version: 3 }
  expect(await feed()).toEqual({ status: 'ok', entries: [] })
  expect(await acknowledge(2)).toEqual({ status: 'not-found' })
  repository.ownerGeneration += 2
  current = null
  expect(await feed()).toEqual({ status: 'ok', entries: [] })
  expect(await acknowledge(2)).toEqual({ status: 'not-found' })
  expect(store).toHaveBeenLastCalledWith({ ...target, version: 2 }, 6)
  expect(mark).toHaveBeenCalledOnce()
})
