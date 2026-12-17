import { expect } from '@playwright/test'
import { appOrigin } from '../../mocks/line/simulator/ports.ts'
import { loginWithLine, scopedTest as test } from '../support/browser-firebase.ts'

test(
  '正式 Account 路由從 Session 解析操作者並套用 IAM 本人政策',
  { tag: '@isolated' },
  async ({ request, actorScope }) => {
    const headers = { origin: appOrigin }
    const read = (data: object) =>
      request.post(appOrigin + '/api/account/read-account', { headers, data })
    expect((await read({})).status()).toBe(401)
    const id = await loginWithLine(request, appOrigin, actorScope[0].token)
    const accountId = 'organization:' + crypto.randomUUID()
    const manage = (path: string, data: object) =>
      request.post(appOrigin + '/api/' + path, { headers, data: { accountId, ...data } })
    expect(await (await manage('account/manage-owners', { action: 'create' })).json()).toEqual({
      status: 'ok',
      version: 1,
    })
    expect(
      (
        await manage('iam/change-owner-eligibility', {
          action: 'remove-member',
          expectedVersion: 1,
          userId: id,
        })
      ).status(),
    ).toBe(409)
    expect(await (await manage('account/manage-owners', { action: 'inspect' })).json()).toEqual({
      status: 'ok',
      ownership: { version: 1, visible: false, members: [id], directOwners: [id] },
    })
    const response = await read({})
    expect(response.status()).toBe(200)
    expect(await response.json()).toEqual({
      status: 'ok',
      account: { id, createdAt: expect.any(String) },
    })
    const denied = await read({ accountId: 'other', subject: 'other' })
    expect(denied.status()).toBe(403)
    expect(await denied.json()).toEqual({ status: 'forbidden' })
    expect((await read({ accountId: 42 })).status()).toBe(400)
    expect((await request.delete(appOrigin + '/api/firebase-session', { headers })).status()).toBe(
      204,
    )
    expect((await read({ accountId: id })).status()).toBe(401)
  },
)
