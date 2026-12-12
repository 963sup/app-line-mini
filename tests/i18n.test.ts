import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import * as m from '../src/app/i18n/generated/messages.js'
import { getLocale } from '../src/app/i18n/generated/runtime.js'
import { paraglideMiddleware } from '../src/app/i18n/generated/server.js'
import { supportedDeviceLocale } from '../src/app/i18n/locale.ts'

test('message catalog keys and interpolation arguments agree', () => {
  const read = (locale: string) =>
    JSON.parse(
      readFileSync(new URL('../messages/' + locale + '.json', import.meta.url), 'utf8'),
    ) as Record<string, string>
  const zh = read('zh-TW')
  const en = read('en')
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  const placeholders = (value: string) =>
    [...value.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort()
  for (const key of Object.keys(zh)) {
    assert.ok(zh[key].trim() && en[key].trim(), key)
    assert.deepEqual(placeholders(zh[key]), placeholders(en[key]), key)
  }
  assert.equal(m.switch_account_named({ name: 'Alice' }, { locale: 'en' }), 'Switch account, Alice')
})

test('device language mapping is bounded to supported locales', () => {
  assert.equal(supportedDeviceLocale('zh-Hant-HK'), 'zh-TW')
  assert.equal(supportedDeviceLocale('en-US'), 'en')
  assert.equal(supportedDeviceLocale('ja'), undefined)
  assert.equal(supportedDeviceLocale('zh-CN'), undefined)
})

test('SSR requests isolate locale, prefer cookie, preserve deep URL and fallback', async () => {
  const url = 'https://example.test/repositories/example?ref=abc'
  const request = (cookie: string, language: string) =>
    paraglideMiddleware(
      new Request(url, { headers: { cookie, 'accept-language': language } }),
      async ({ request }) => {
        await Promise.resolve()
        assert.equal(request.url, url)
        return new Response(JSON.stringify([getLocale(), m.home()]))
      },
    )
  const responses = await Promise.all([
    request('APP_LOCALE=en', 'zh-TW'),
    request('APP_LOCALE=zh-TW', 'en'),
    request('', 'en-US'),
    request('APP_LOCALE=invalid', 'ja'),
  ])
  assert.deepEqual(await Promise.all(responses.map((r) => r.json())), [
    ['en', 'Home'],
    ['zh-TW', '首頁'],
    ['en', 'Home'],
    ['zh-TW', '首頁'],
  ])
})
