import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as v from 'valibot'
import { readPublicRepositorySummaryContract as contract } from '../../../contracts/operations/repository/read-public-container.contract.ts'

void test('repository summary accepts existing locators and rejects invalid identifiers', () => {
  assert.deepEqual(v.parse(contract.input, { ownerId: 'a', id: 'b', extra: 1 }), {
    ownerId: 'a',
    id: 'b',
  })
  assert.throws(() => v.parse(contract.input, { ownerId: ' ', id: 'b' }), /缺少有效的資源識別/)
})

void test('repository summary validates both public outcomes', () => {
  for (const value of [{ status: 'ok', container: { title: 'repo' } }, { status: 'not-found' }])
    assert.deepEqual(v.parse(contract.output, value), value)
  assert.equal(v.safeParse(contract.output, { status: 'ok' }).success, false)
})

void test('HTTP success status and wire body follow contract, failures keep status', async () => {
  const { contractJsonEndpoint } =
    await import('../../../../../infrastructure/http/response/json-endpoint.server.ts')
  const request = new Request('https://example.test/?ownerId=a&id=b')
  const result = { status: 'ok', container: { title: 'repo' } } as const
  await assert.rejects(
    contractJsonEndpoint(request, contract, () => Promise.try(() => JSON.parse('{"status":"ok"}'))),
    v.ValiError,
  )
  for (const status of [200, 201, 204]) {
    const endpoint = { ...contract, http: { ...contract.http, status } }
    const response = await contractJsonEndpoint(request, endpoint, () => Promise.resolve(result))
    assert.equal(response.status, status)
    if (status === 204) assert.equal(response.body, null)
    else assert.deepEqual(await response.json(), result)
    const denied = await contractJsonEndpoint(request, endpoint, () =>
      Promise.resolve({ status: 'not-found' } as const),
    )
    assert.equal(denied.status, 404)
    assert.deepEqual(await denied.json(), { status: 'not-found' })
  }
})
