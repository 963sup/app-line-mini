import { guestMode } from '../line/guest-mode.ts'
import './require-emulators.ts'
import { adminApp } from '../../src/infrastructure/integrations/firebase-admin/app.server.ts'
import { lineIdentity } from '../../src/bootstrap/operations/account/line-identity.server.ts'
import { mockChannelId, mockIdentities } from '../config/mock-values.ts'

const app = adminApp()
if (app.options.projectId !== 'demo-app-line-mini')
  throw new Error('本機種子資料需要 Firebase Emulator')
if (!guestMode(process.env.VITE_MOCK_WORKSPACE))
  for (const identity of mockIdentities)
    await lineIdentity.registerVerifiedLineIdentity(mockChannelId, identity.subject, identity.name)

if (process.env.VITE_MOCK_WORKSPACE === '1') {
  const { seedBusinessWorkspace } = await import('./business-workspace.ts')
  await seedBusinessWorkspace()
}
