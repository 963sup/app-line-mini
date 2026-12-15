import type { messagingApi } from '@line/bot-sdk'

/** Official imagemap-specific message, actions and geometry; general actions are not interchangeable. */
export type ImagemapMessage = messagingApi.ImagemapMessage
export type ImagemapAction = messagingApi.ImagemapAction
export type ImagemapArea = messagingApi.ImagemapArea
export type ImagemapBaseSize = messagingApi.ImagemapBaseSize
export type ImagemapExternalLink = messagingApi.ImagemapExternalLink
export type ImagemapVideo = messagingApi.ImagemapVideo
export type MessageImagemapAction = messagingApi.MessageImagemapAction
export type URIImagemapAction = messagingApi.URIImagemapAction
export type ClipboardImagemapAction = messagingApi.ClipboardImagemapAction
