import { expect, expectTypeOf, it } from 'vitest'
import * as sdk from '@line/bot-sdk'
import type { Liff } from '@line/liff'

// Reviewed client operations, independent of which endpoints the product calls.
// A response-metadata overload belongs to the same operation.
function operations(client: object, expected: string) {
  const names = Object.getOwnPropertyNames(client).filter(
    (name) => name !== 'constructor' && !name.endsWith('WithHttpInfo'),
  )
  expect(names.sort()).toEqual(expected.trim().split(/\s+/).sort())
}

it('detects additions and removals across the ten LINE Bot API clients', () => {
  operations(
    sdk.channelAccessToken.ChannelAccessTokenClient.prototype,
    `getsAllValidChannelAccessTokenKeyIds issueChannelToken issueChannelTokenByJWT
    issueStatelessChannelToken issueStatelessChannelTokenByClientSecret
    issueStatelessChannelTokenByJWTAssertion revokeChannelToken revokeChannelTokenByJWT
    verifyChannelToken verifyChannelTokenByJWT`,
  )
  operations(
    sdk.insight.InsightClient.prototype,
    `getFriendsDemographics getMessageEvent getNumberOfFollowers getNumberOfMessageDeliveries
    getRichMenuInsightDaily getRichMenuInsightSummary getStatisticsPerUnit`,
  )
  operations(sdk.liff.LiffClient.prototype, `addLIFFApp deleteLIFFApp getAllLIFFApps updateLIFFApp`)
  operations(
    sdk.manageAudience.ManageAudienceBlobClient.prototype,
    `addUserIdsToAudience createAudienceForUploadingUserIds`,
  )
  operations(
    sdk.manageAudience.ManageAudienceClient.prototype,
    `addAudienceToAudienceGroup createAudienceGroup createClickBasedAudienceGroup
    createImpBasedAudienceGroup deleteAudienceGroup getAudienceData getAudienceGroups
    getSharedAudienceData getSharedAudienceGroups updateAudienceGroupDescription`,
  )
  operations(
    sdk.messagingApi.MessagingApiBlobClient.prototype,
    `getMessageContent getMessageContentPreview getMessageContentTranscodingByMessageId
    getRichMenuImage setRichMenuImage`,
  )
  operations(
    sdk.messagingApi.MessagingApiClient.prototype,
    `broadcast cancelDefaultRichMenu closeCoupon createCoupon createRichMenu
    createRichMenuAlias deleteRichMenu deleteRichMenuAlias getAggregationUnitNameList
    getAggregationUnitUsage getBotInfo getCouponDetail getDefaultRichMenuId getFollowers
    getGroupMemberCount getGroupMemberProfile getGroupMembersIds getGroupSummary
    getJoinedMembershipUsers getMembershipList getMembershipSubscription getMessageQuota
    getMessageQuotaConsumption getNarrowcastProgress getNumberOfSentBroadcastMessages
    getNumberOfSentMulticastMessages getNumberOfSentPushMessages
    getNumberOfSentReplyMessages getPNPMessageStatistics
    getPNPTemplatedMessageStatistics getProfile getRichMenu getRichMenuAlias
    getRichMenuAliasList getRichMenuBatchProgress getRichMenuIdOfUser getRichMenuList
    getRoomMemberCount getRoomMemberProfile getRoomMembersIds getWebhookEndpoint
    issueLinkToken leaveGroup leaveRoom linkRichMenuIdToUser linkRichMenuIdToUsers
    listCoupon markMessagesAsRead markMessagesAsReadByToken multicast narrowcast
    pushMessage pushMessagesByPhone pushTemplatedMessagesByPhone replyMessage
    richMenuBatch setDefaultRichMenu setWebhookEndpoint showLoadingAnimation
    testWebhookEndpoint unlinkRichMenuIdFromUser unlinkRichMenuIdFromUsers
    updateRichMenuAlias validateBroadcast validateMulticast validateNarrowcast
    validatePush validateReply validateRichMenuBatchRequest validateRichMenuObject`,
  )
  operations(sdk.moduleAttach.LineModuleAttachClient.prototype, `attachModule`)
  operations(
    sdk.moduleOperation.LineModuleClient.prototype,
    `acquireChatControl detachModule getModules releaseChatControl`,
  )
  operations(sdk.shop.ShopClient.prototype, `missionStickerV3`)
})

it('pins wire discriminants and requires the reviewed LIFF browser capabilities', () => {
  expectTypeOf<sdk.messagingApi.Message['type']>().toEqualTypeOf<
    | 'audio'
    | 'coupon'
    | 'flex'
    | 'image'
    | 'imagemap'
    | 'location'
    | 'sticker'
    | 'template'
    | 'text'
    | 'textV2'
    | 'video'
  >()
  expectTypeOf<sdk.messagingApi.Action['type']>().toEqualTypeOf<
    | 'camera'
    | 'cameraRoll'
    | 'clipboard'
    | 'datetimepicker'
    | 'location'
    | 'message'
    | 'postback'
    | 'richmenuswitch'
    | 'uri'
  >()
  expectTypeOf<sdk.messagingApi.Template['type']>().toEqualTypeOf<
    'buttons' | 'carousel' | 'confirm' | 'image_carousel'
  >()
  expectTypeOf<sdk.messagingApi.ImagemapAction['type']>().toEqualTypeOf<
    'clipboard' | 'message' | 'uri'
  >()
  expectTypeOf<sdk.messagingApi.FlexContainer['type']>().toEqualTypeOf<'bubble' | 'carousel'>()
  expectTypeOf<sdk.messagingApi.FlexComponent['type']>().toEqualTypeOf<
    'box' | 'button' | 'filler' | 'icon' | 'image' | 'separator' | 'span' | 'text' | 'video'
  >()
  expectTypeOf<sdk.webhook.Event['type']>().toEqualTypeOf<
    | 'accountLink'
    | 'activated'
    | 'beacon'
    | 'botResumed'
    | 'botSuspended'
    | 'deactivated'
    | 'delivery'
    | 'follow'
    | 'join'
    | 'leave'
    | 'memberJoined'
    | 'memberLeft'
    | 'membership'
    | 'message'
    | 'messageEdited'
    | 'module'
    | 'postback'
    | 'unfollow'
    | 'unsend'
    | 'videoPlayComplete'
  >()
  expectTypeOf<
    | 'closeWindow'
    | 'createShortcutOnHomeScreen'
    | 'getAccessToken'
    | 'getAppLanguage'
    | 'getContext'
    | 'getDecodedIDToken'
    | 'getFriendship'
    | 'getIDToken'
    | 'getIsVideoAutoPlay'
    | 'getLanguage'
    | 'getLineVersion'
    | 'getOS'
    | 'getOrigins'
    | 'getProfile'
    | 'getProfilePlus'
    | 'getVersion'
    | 'iap'
    | 'id'
    | 'init'
    | 'isApiAvailable'
    | 'isInClient'
    | 'isLoggedIn'
    | 'isSubWindow'
    | 'login'
    | 'logout'
    | 'openWindow'
    | 'permanentLink'
    | 'permission'
    | 'ready'
    | 'requestFriendship'
    | 'scanCodeV2'
    | 'sendMessages'
    | 'shareTargetPicker'
    | 'subWindow'
    | 'use'
  >().toExtend<keyof Liff>()
})
