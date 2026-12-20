import type { messagingApi } from '@line/bot-sdk'

export { mockSubject as userId } from '../config/config-mock-values.mock.ts'
export const liffAdminToken = 'local-liff-admin'
export const botToken = 'local-bot-access-token'
export const miniAppToken = 'local-mini-app-channel-token'
export { userAccessToken } from '../config/config-mock-values.mock.ts'
export const templateName = 'fixture_en'
export const messages = [{ type: 'text', text: '測試' }] satisfies Array<messagingApi.Message>
export const groupId = 'C' + '2'.repeat(32)
export const roomId = 'R' + '3'.repeat(32)
export const messageId = '123456789'
export const readToken = 'fixture-read-token'
// A 1x1 PNG serves as deterministic binary message and preview content.
export const content = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  'base64',
)
export const channelId = 'local-login-channel'
export const channelSecret = 'local-notifier-secret'
export const clientAssertion = 'fixture-registered-client-assertion'
