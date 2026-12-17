import type { Liff } from '@line/liff'

/** Official SDK IAP surface only; no payment, order, server callback or product entitlement is activated. */
export type InAppPurchaseProtocol = Pick<Liff, 'iap'>
