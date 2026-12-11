import './require-emulators.ts'
import { adminApp } from '../../src/infrastructure/integrations/firebase/admin/app.server.ts'
import { registerVerifiedLineIdentity } from '../../src/infrastructure/persistence/account/firestore/line-identity.server.ts'
import { mockChannelId, mockIdentities } from '../config/mock-values.ts'

const app = adminApp()
if (app.options.projectId !== 'demo-app-line-mini')
  throw new Error('本機種子資料需要 Firebase Emulator')
for (const identity of mockIdentities)
  await registerVerifiedLineIdentity(mockChannelId, identity.subject, identity.name)
