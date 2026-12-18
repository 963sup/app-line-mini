import type { messagingApi } from '@line/bot-sdk'

/** Official outbound message and basic message variants; do not substitute webhook or LIFF message types. */
export type Message = messagingApi.Message
export type TextMessage = messagingApi.TextMessage
export type TextMessageV2 = messagingApi.TextMessageV2
export type StickerMessage = messagingApi.StickerMessage
export type ImageMessage = messagingApi.ImageMessage
export type VideoMessage = messagingApi.VideoMessage
export type AudioMessage = messagingApi.AudioMessage
export type LocationMessage = messagingApi.LocationMessage
export type CouponMessage = messagingApi.CouponMessage
export type QuickReply = messagingApi.QuickReply
export type QuickReplyItem = messagingApi.QuickReplyItem
export type Sender = messagingApi.Sender
export type Emoji = messagingApi.Emoji
export type EmojiSubstitutionObject = messagingApi.EmojiSubstitutionObject
export type MentionSubstitutionObject = messagingApi.MentionSubstitutionObject
export type SubstitutionObject = messagingApi.SubstitutionObject
