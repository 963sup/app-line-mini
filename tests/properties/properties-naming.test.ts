import { expect, test } from 'vitest'
import { validModulePath } from '../../scripts/check/check-naming.tool.ts'

test('module ownership and runtime role must agree with placement', () => {
  for (const name of [
    'src/interfaces/app/pages/global/global-home.page.tsx',
    'src/bootstrap/operations/account/account-public.server.ts',
    'src/infrastructure/integrations/line/mini-app/line-url.protocol.ts',
    'scripts/check/check-naming.tool.ts',
    'tests/oracles/iam/iam-invitation.oracle.test.ts',
    'src/interfaces/routes/api/repositories/$ownerId/route.ts',
    'mocks/firebase/firebase-seed.mock.ts',
  ])
    expect(validModulePath(name), name).toBe(true)
  for (const name of [
    'src/interfaces/app/pages/global/Home.tsx',
    'src/interfaces/app/pages/global/global-home.view.ts',
    'src/interfaces/app/pages/global/account-home.page.tsx',
    'src/interfaces/app/features/iam/index.ts',
    'src/bootstrap/operations/account/iam-public.server.ts',
    'src/core/identity/identity-identity-principal.core.ts',
    'src/infrastructure/integrations/line/line-x.unknown.ts',
    'scripts/dev/test.ts',
    'tests/e2e/e2e-check.test.ts',
    'tests/oracles/iam/invitation.oracle.test.ts',
    'src/interfaces/routes/api/repositories/$ownerId/anything.ts',
    'src/interfaces/shadcn/other/Fake.ts',
    'mocks/firebase/firebase-seed.ts',
    'unchecked/path.ts',
    'bad.js',
  ])
    expect(validModulePath(name), name).toBe(false)
})

test('source adapters retain their direction and persistence owner', () => {
  const maintenance = 'http/http-maintenance.server.ts'
  expect(validModulePath('src/contexts/platform/adapters/inbound/' + maintenance)).toBe(true)
  expect(validModulePath('src/contexts/platform/adapters/outbound/' + maintenance)).toBe(false)
  expect(validModulePath('src/adapters/in/' + maintenance)).toBe(false)
  const area = 'src/contexts/governance/adapters/'
  const store = 'persistence/iam/firestore/iam-profile.server.ts'
  const rpc = 'functions/iam/addresses/list-addresses.functions.ts'
  expect(validModulePath(area + 'inbound/' + rpc)).toBe(true)
  expect(validModulePath(area + 'outbound/' + store)).toBe(true)
  for (const path of [
    area + 'outbound/' + rpc,
    area + 'inbound/' + store,
    'src/contexts/communication/adapters/outbound/' + store,
    'src/infrastructure/' + store,
    'src/interfaces/routes/' + rpc,
    'src/adapters/in/line/line-login.server.ts',
  ])
    expect(validModulePath(path)).toBe(false)
})

test('interface sources belong to their interface and channel', () => {
  for (const file of [
    'app/pages/global/global-home.page.tsx',
    'routes/api/line/route.ts',
    'shadcn/lib/utils.ts',
    'webhooks/line/route.ts',
    'webhooks/telegram/telegram-webhook.server.ts',
  ]) {
    expect(validModulePath('src/interfaces/' + file), file).toBe(true)
    expect(validModulePath('src/' + file), file).toBe(false)
  }
  expect(validModulePath('src/interfaces/webhooks/line/telegram-webhook.server.ts')).toBe(false)
})
