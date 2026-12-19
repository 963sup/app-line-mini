import { registrationChatId } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import {
  lineIdentity,
  registeredBindingState,
  tokenForBoundUid,
} from '../account/line-identity.server.ts'
import { exchangeLineLogin } from '../../../contexts/governance/iam/contracts/application.ts'
import { lineEntries } from '../../../environments/line.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/config.server.ts'
import { verifyLineEntry } from '../../../infrastructure/integrations/line/authentication/verify-id-token.server.ts'

import { receiveLineLogin } from '../../../adapters/in/line/login.server.ts'

export { parseLineTokenExchangeInput } from '../../../adapters/in/line/login.server.ts'

export function exchangeLineToken(request: Request) {
  return receiveLineLogin(
    request,
    (token, referral) => {
      const channelId = loginChannelId()
      return exchangeLineLogin(token, referral, {
        verify: verifyLineEntry(lineEntries.miniApp.channelId, channelId),
        binding: (subject) => registeredBindingState(channelId, subject),
        enroll: (subject, ref) =>
          lineIdentity.registerVerifiedLineIdentity(channelId, subject, undefined, ref),
        token: tokenForBoundUid,
      })
    },
    registrationChatId,
  )
}
