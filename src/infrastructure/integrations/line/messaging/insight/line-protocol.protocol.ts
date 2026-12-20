import type { insight, messagingApi } from '@line/bot-sdk'

/** Official analytics and aggregation operation types; account and data eligibility apply. */
export type InsightProtocol = Pick<
  insight.InsightClient,
  | 'getFriendsDemographics'
  | 'getMessageEvent'
  | 'getNumberOfFollowers'
  | 'getNumberOfMessageDeliveries'
  | 'getRichMenuInsightDaily'
  | 'getRichMenuInsightSummary'
  | 'getStatisticsPerUnit'
>

export type AggregationProtocol = Pick<
  messagingApi.MessagingApiClient,
  | 'getAggregationUnitNameList'
  | 'getAggregationUnitUsage'
  | 'getNumberOfSentBroadcastMessages'
  | 'getNumberOfSentMulticastMessages'
  | 'getNumberOfSentPushMessages'
  | 'getNumberOfSentReplyMessages'
>
