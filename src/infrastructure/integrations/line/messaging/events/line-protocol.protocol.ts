import type { webhook } from '@line/bot-sdk'

/** Official inbound event union; parsing, signature checks and dispatch remain separate. */
export type Event = webhook.Event
export type Source = webhook.Source
export type DeliveryContext = webhook.DeliveryContext
export type EventMode = webhook.EventMode
export type MessageEvent = webhook.MessageEvent
export type MessageEditedEvent = webhook.MessageEditedEvent
export type UnsendEvent = webhook.UnsendEvent
export type FollowEvent = webhook.FollowEvent
export type UnfollowEvent = webhook.UnfollowEvent
export type JoinEvent = webhook.JoinEvent
export type LeaveEvent = webhook.LeaveEvent
export type MemberJoinedEvent = webhook.MemberJoinedEvent
export type MemberLeftEvent = webhook.MemberLeftEvent
export type PostbackEvent = webhook.PostbackEvent
export type VideoPlayCompleteEvent = webhook.VideoPlayCompleteEvent
export type BeaconEvent = webhook.BeaconEvent
export type AccountLinkEvent = webhook.AccountLinkEvent
export type MembershipEvent = webhook.MembershipEvent
export type ActivatedEvent = webhook.ActivatedEvent
export type DeactivatedEvent = webhook.DeactivatedEvent
export type BotResumedEvent = webhook.BotResumedEvent
export type BotSuspendedEvent = webhook.BotSuspendedEvent
export type ModuleEvent = webhook.ModuleEvent
export type PnpDeliveryCompletionEvent = webhook.PnpDeliveryCompletionEvent
