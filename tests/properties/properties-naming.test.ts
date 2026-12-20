import { expect, test } from 'vitest'
import { validModulePath } from '../../scripts/check/check-naming.tool.ts'

test('module ownership and runtime role must agree with placement', () => {
  for (const name of [
    'src/app/pages/global/global-home.page.tsx',
    'src/bootstrap/operations/account/account-public.server.ts',
    'src/infrastructure/integrations/line/mini-app/line-url.protocol.ts',
    'scripts/check/check-naming.tool.ts',
    'tests/oracles/iam/iam-invitation.oracle.test.ts',
    'src/routes/api/repositories/$ownerId/route.ts',
    'mocks/firebase/firebase-seed.mock.ts',
  ])
    expect(validModulePath(name), name).toBe(true)
  for (const name of [
    'src/app/pages/global/Home.tsx',
    'src/app/pages/global/global-home.view.ts',
    'src/app/pages/global/account-home.page.tsx',
    'src/app/features/iam/index.ts',
    'src/bootstrap/operations/account/iam-public.server.ts',
    'src/core/identity/identity-identity-principal.core.ts',
    'src/infrastructure/integrations/line/line-x.unknown.ts',
    'scripts/dev/test.ts',
    'tests/e2e/e2e-check.test.ts',
    'tests/oracles/iam/invitation.oracle.test.ts',
    'src/routes/api/repositories/$ownerId/anything.ts',
    'src/shadcn/other/Fake.ts',
    'mocks/firebase/firebase-seed.ts',
    'unchecked/path.ts',
    'bad.js',
  ])
    expect(validModulePath(name), name).toBe(false)
})
