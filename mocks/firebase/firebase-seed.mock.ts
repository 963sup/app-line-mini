import './firebase-require-emulators.mock.ts'
import { adminApp } from '../../src/infrastructure/integrations/firebase-admin/firebase-admin-app.server.ts'
import { lineIdentity } from '../../src/bootstrap/operations/account/account-line-identity.server.ts'
import { mockChannelId, mockIdentities } from '../config/config-mock-values.mock.ts'

const app = adminApp()
if (app.options.projectId !== 'demo-app-line-mini')
  throw new Error('本機種子資料需要 Firebase Emulator')
for (const identity of mockIdentities)
  await lineIdentity.registerVerifiedLineIdentity(mockChannelId, identity.subject, identity.name)
