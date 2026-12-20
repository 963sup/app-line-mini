import type { messagingApi } from '@line/bot-sdk'

/** Official endpoint administration; no webhook changes are performed by the type declaration. */
export type WebhookAdministrationProtocol = Pick<
  messagingApi.MessagingApiClient,
  'getWebhookEndpoint' | 'setWebhookEndpoint' | 'testWebhookEndpoint'
>
