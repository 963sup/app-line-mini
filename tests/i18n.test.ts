import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { unlocalizedCopy } from './architecture/i18n-sources.ts'
import * as m from '../src/app/i18n/generated/messages.js'
import { getLocale } from '../src/app/i18n/generated/runtime.js'
import { paraglideMiddleware } from '../src/app/i18n/generated/server.js'
import { currencyFormatter, formatDate, formatNumber } from '../src/app/i18n/formatting.ts'
import { failureCode, failureText, publicFailureText } from '../src/app/feedback/failure-text.ts'
import { supportedDeviceLocale } from '../src/app/i18n/locale.ts'

void test('message catalog keys and interpolation arguments agree', () => {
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
  // Matching keys and placeholders alone cannot detect swapped business labels.
  assert.equal(m.six_tile_menu({}, { locale: 'zh-TW' }), '六格選單')
  assert.equal(m.six_tile_menu({}, { locale: 'en' }), 'Six-tile menu')
  assert.equal(m.public_to_signed_in_users({}, { locale: 'zh-TW' }), '公開給已登入的使用者')
  assert.equal(m.public_to_signed_in_users({}, { locale: 'en' }), 'Public to signed-in users')
})

void test('device language mapping is bounded to supported locales', () => {
  assert.equal(supportedDeviceLocale('zh-Hant-HK'), 'zh-TW')
  assert.equal(supportedDeviceLocale('en-US'), 'en')
  assert.equal(supportedDeviceLocale('ja'), undefined)
  assert.equal(supportedDeviceLocale('zh-CN'), undefined)
})

void test('SSR requests isolate locale, prefer cookie, preserve deep URL and fallback', async () => {
  const url = 'https://example.test/repositories/example?ref=abc'
  const request = (cookie: string, language: string) =>
    paraglideMiddleware(
      new Request(url, { headers: { cookie, 'accept-language': language } }),
      async ({ request: inputRequest }) => {
        await Promise.resolve()
        assert.equal(inputRequest.url, url)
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

void test('formatting and operation failures use the isolated request locale without changing source codes', async () => {
  const date = new Date('2026-01-02T12:00:00Z')
  const options = { dateStyle: 'long', timeZone: 'UTC' } as const
  await Promise.all(
    (['zh-TW', 'en'] as const).map(async (locale) => {
      await paraglideMiddleware(
        new Request('https://example.test', { headers: { cookie: `APP_LOCALE=${locale}` } }),
        async () => {
          await Promise.resolve()
          assert.equal(
            formatDate(date, options),
            new Intl.DateTimeFormat(locale, options).format(date),
          )
          assert.equal(formatNumber(1234.5), new Intl.NumberFormat(locale).format(1234.5))
          assert.equal(
            currencyFormatter('JPY').format(1234),
            new Intl.NumberFormat(locale, {
              style: 'currency',
              currency: 'JPY',
              currencyDisplay: 'code',
            }).format(1234),
          )
          assert.equal(
            failureText({ status: 'conflict' }),
            `${m.failure_conflict({}, { locale })} (conflict)`,
          )
          assert.equal(failureText({ status: 'unknown-code' }), 'unknown-code')
          const fallback = m.feed_load_failed({}, { locale })
          assert.equal(
            publicFailureText({ status: 'forbidden' }, fallback),
            `${m.failure_forbidden({}, { locale })} (forbidden)`,
          )
          assert.equal(publicFailureText({ status: 'unknown-code' }, fallback), fallback)
          assert.equal(publicFailureText(new Error('private diagnostic'), fallback), fallback)
          assert.equal(failureCode({ status: 'invalid' }), 'invalid')
          return new Response('ok')
        },
      )
    }),
  )
})

void test('UI copy guard rejects literal Chinese labels and validation messages, not source identifiers', () => {
  assert.equal(
    unlocalizedCopy(
      'example.tsx',
      "const example = <p aria-label={'標籤 ' + name}>文字{open ? '開啟' : '關閉'}</p>",
    ).length,
    4,
  )
  assert.equal(
    unlocalizedCopy('example.tsx', "const form = v.minLength(1, '請輸入名稱')").length,
    1,
  )
  assert.deepEqual(
    unlocalizedCopy(
      'example.tsx',
      "const path = '資料'; const example = <p data-id={path}>{m.name()}</p>",
    ),
    [],
  )
  const findings: Array<string> = []
  for (const root of ['src/app', 'src/routes']) {
    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.tsx') || file.includes('/generated/')) continue
      const path = resolve(root, file)
      for (const finding of unlocalizedCopy(path, readFileSync(path, 'utf8')))
        findings.push(root + '/' + file + ':' + finding.line + ' ' + finding.text)
    }
  }
  assert.deepEqual(findings, [], 'Move direct presentation copy into typed message catalogs.')
})

void test('workspace navigation labels genuinely switch between supported languages', () => {
  const labels = [
    m.home,
    m.dashboard,
    m.explore,
    m.search,
    m.notifications,
    m.feed,
    m.all_issues,
    m.all_repositories,
    m.all_projects,
    m.all_discussions,
    m.schedule,
    m.tasks,
    m.reminders,
    m.announcements,
    m.points,
    m.finance,
    m.ledger,
    m.applications,
    m.approvals,
    m.reconciliation,
    m.budget,
    m.features,
    m.account_menu,
    m.profile,
    m.repositories,
    m.projects_nav,
    m.organizations,
    m.enterprises,
    m.settings,
    m.stars,
    m.gists,
    m.sponsors,
    m.sidebar_nav,
  ]
  for (const label of labels) {
    assert.match(label({}, { locale: 'zh-TW' }), /[\u3400-\u9fff]/u)
    assert.doesNotMatch(label({}, { locale: 'en' }), /[\u3400-\u9fff]/u)
  }
})
