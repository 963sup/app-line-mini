import { syncAccountMenu } from './line-account-registration.server.ts'
import { lineIdentity, registeredBindingState } from '../account/line-identity.server.ts'
import { exchangeLineLogin } from '../../../contexts/iam/contracts/application.ts'
import { lineEntries } from '../../../environments/line.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/config.server.ts'
import { lineVerifier } from '../../../infrastructure/integrations/line/authentication/verify-id-token.server.ts'

import { receiveLineLogin } from '../../../adapters/in/line/login.server.ts'

export { parseLineTokenExchangeInput } from '../../../adapters/in/line/login.server.ts'

export function exchangeLineToken(request: Request) {
  return receiveLineLogin(request, (token, referral) => {
    const channelId = loginChannelId()
    return exchangeLineLogin(token, referral, {
      verify: async (credential) =>
        (await lineVerifier(lineEntries.miniApp.channelId)(credential)) ??
        lineVerifier(channelId)(credential),
      binding: (subject) => registeredBindingState(channelId, subject),
      afterEnrollment: syncAccountMenu,
      enroll: (subject, ref) =>
        lineIdentity.registerVerifiedLineIdentity(channelId, subject, undefined, ref),
      token: (subject) => lineIdentity.tokenForRegisteredLineUser(channelId, subject),
    })
  })
}
