import type { messagingApi } from '@line/bot-sdk'

/** Official action union; each message carrier still has its own allowed subset and platform constraints. */
export type Action = messagingApi.Action
export type PostbackAction = messagingApi.PostbackAction
export type MessageAction = messagingApi.MessageAction
export type URIAction = messagingApi.URIAction
export type DatetimePickerAction = messagingApi.DatetimePickerAction
export type CameraAction = messagingApi.CameraAction
export type CameraRollAction = messagingApi.CameraRollAction
export type LocationAction = messagingApi.LocationAction
export type RichMenuSwitchAction = messagingApi.RichMenuSwitchAction
export type ClipboardAction = messagingApi.ClipboardAction
