import type { messagingApi } from '@line/bot-sdk'

/** Official coupon management operation types; availability and activation require channel eligibility. */
export type CouponProtocol = Pick<
  messagingApi.MessagingApiClient,
  'closeCoupon' | 'createCoupon' | 'getCouponDetail' | 'listCoupon'
>
