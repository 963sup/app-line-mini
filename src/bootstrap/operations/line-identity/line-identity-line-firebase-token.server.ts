import {
  lineIdentity,
  registeredBindingState,
  tokenForBoundUid,
} from '../account/account-line-identity.server.ts'
import { exchangeLineLogin } from '../../../contexts/governance/contracts/iam-application.api.ts'
import { lineEntries } from '../../../environments/environment-line.config.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/line-config.server.ts'
import { verifyLineEntry } from '../../../infrastructure/integrations/line/authentication/line-verify-id-token.server.ts'

export { registrationChatId } from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'

/** Bind credential exchange to the configured LINE channel and current enrollment. */
export function exchangeLineToken(token: string, referral?: string) {
  const channelId = loginChannelId()
  return exchangeLineLogin(token, referral, {
    verify: verifyLineEntry(lineEntries.miniApp.channelId, channelId),
    binding: (subject) => registeredBindingState(channelId, subject),
    enroll: (subject, ref) =>
      lineIdentity.registerVerifiedLineIdentity(channelId, subject, undefined, ref),
    token: tokenForBoundUid,
  })
}
