import type { InterfaceLocale } from '../../../../contexts/platform/contracts/preference-public.api.ts'
import type {
  ConversationResponsePorts,
  ConversationSummary,
} from '../../../../contexts/communication/contracts/channel-public.api.ts'

/** Subject resolution belongs to Repository. Without content only check the original event receipt. */
export function lineConversationDelivery(
  event: { destination: string; eventId: string; timestamp: number },
  localeFor: (subject: string) => Promise<InterfaceLocale | undefined>,
  classify: (
    error: unknown,
    sending: boolean,
  ) => { status: number; retryable: boolean; unconfirmed: boolean },
  send: (
    recipient: string,
    destination: string,
    eventId: string,
    summary: ConversationSummary | null | undefined,
    timestamp: number,
    locale: InterfaceLocale | undefined,
  ) => Promise<boolean>,
): ConversationResponsePorts['deliver'] {
  return async (recipient, summary, subject) => {
    const locale = subject ? await localeFor(subject) : undefined
    try {
      return await send(
        recipient,
        event.destination,
        event.eventId,
        subject ? summary : undefined,
        event.timestamp,
        locale,
      )
    } catch (error) {
      const failure = classify(error, true)
      if (failure.status && !failure.retryable && !failure.unconfirmed)
        throw new Error('摘要派送遭拒')
      // Never acknowledge an unknown outcome or start a second send.
      throw new Error('摘要派送未確認')
    }
  }
}
