import { identityApp, registerVerifiedLineIdentity } from '../../src/integrations/firebase/admin/identity.server.ts'
import { mockIdentities } from '../config/mock-values.ts'
import { mockChannelId } from '../line/authentication/verify-mock.ts'

const app = identityApp()
if (app.options.projectId !== 'demo-line-mini-app') throw new Error('本機種子資料需要 Firebase Emulator')
for (const identity of mockIdentities)
  await registerVerifiedLineIdentity(mockChannelId, identity.subject, identity.name)
