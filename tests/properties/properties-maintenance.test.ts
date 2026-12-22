import { expect, test, vi } from 'vitest'
import { receiveMaintenanceRequest } from '../../src/contexts/platform/adapters/inbound/http/maintenance.http.server.ts'

function request(authorization: string) {
  return new Request('https://example.test/api/internal/repository-event-retries', {
    headers: { authorization },
  })
}

test('reject unauthenticated maintenance before provisioning a sweep', async () => {
  const sweep = vi.fn<() => Promise<number>>().mockResolvedValue(0)
  for (const [secret, authorization] of [
    [undefined, 'Bearer undefined'],
    ['', 'Bearer '],
    ['expected', ''],
    ['expected', 'Bearer other'],
    ['expected', 'Basic expected'],
  ] as const) {
    const response = await receiveMaintenanceRequest(request(authorization), secret, sweep)
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).toBe('')
  }
  expect(sweep).not.toHaveBeenCalled()
})

test.each([
  [0, 200],
  [2, 503],
])('report %i failed jobs from a single authorized sweep', async (failed, status) => {
  const sweep = vi.fn<() => Promise<number>>().mockResolvedValue(failed)
  const response = await receiveMaintenanceRequest(request('Bearer expected'), 'expected', sweep)
  expect(sweep).toHaveBeenCalledTimes(1)
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toEqual({ failed })
})
