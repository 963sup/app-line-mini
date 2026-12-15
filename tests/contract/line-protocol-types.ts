import type {
  channelAccessToken,
  insight,
  liff,
  manageAudience,
  messagingApi,
  moduleAttach,
  moduleOperation,
  shop,
  webhook,
} from '@line/bot-sdk'
import type { ChannelTokenProtocol } from '../../src/infrastructure/integrations/line/authentication/protocol.ts'
import type {
  Action,
  PostbackAction,
  MessageAction,
  URIAction,
  DatetimePickerAction,
  CameraAction,
  CameraRollAction,
  LocationAction,
  RichMenuSwitchAction,
  ClipboardAction,
} from '../../src/infrastructure/integrations/line/messaging/actions/protocol.ts'
import type {
  AudienceProtocol,
  AudienceUploadProtocol,
} from '../../src/infrastructure/integrations/line/messaging/audience/protocol.ts'
import type { BotProtocol } from '../../src/infrastructure/integrations/line/messaging/bot/protocol.ts'
import type {
  MessageContentProtocol,
  ChatDisplayProtocol,
} from '../../src/infrastructure/integrations/line/messaging/content/protocol.ts'
import type { CouponProtocol } from '../../src/infrastructure/integrations/line/messaging/coupon/protocol.ts'
import type { DeliveryProtocol } from '../../src/infrastructure/integrations/line/messaging/delivery/protocol.ts'
import type {
  Event,
  AccountLinkEvent,
  ActivatedEvent,
  BeaconEvent,
  BotResumedEvent,
  BotSuspendedEvent,
  DeactivatedEvent,
  PnpDeliveryCompletionEvent,
  FollowEvent,
  JoinEvent,
  LeaveEvent,
  MemberJoinedEvent,
  MemberLeftEvent,
  MembershipEvent,
  MessageEvent,
  MessageEditedEvent,
  ModuleEvent,
  PostbackEvent,
  UnfollowEvent,
  UnsendEvent,
  VideoPlayCompleteEvent,
} from '../../src/infrastructure/integrations/line/messaging/events/protocol.ts'
import type { GroupProtocol } from '../../src/infrastructure/integrations/line/messaging/group/protocol.ts'
import type {
  InsightProtocol,
  AggregationProtocol,
} from '../../src/infrastructure/integrations/line/messaging/insight/protocol.ts'
import type {
  Message,
  TextMessage,
  TextMessageV2,
  StickerMessage,
  ImageMessage,
  VideoMessage,
  AudioMessage,
  LocationMessage,
  CouponMessage,
} from '../../src/infrastructure/integrations/line/messaging/messages/components/protocol.ts'
import type { FlexBubble } from '../../src/infrastructure/integrations/line/messaging/messages/flex/bubble.ts'
import type { FlexCarousel } from '../../src/infrastructure/integrations/line/messaging/messages/flex/carousel.ts'
import type {
  FlexMessage,
  FlexContainer,
} from '../../src/infrastructure/integrations/line/messaging/messages/flex/message.ts'
import type {
  FlexComponent,
  FlexBox,
  FlexButton,
  FlexFiller,
  FlexIcon,
  FlexImage,
  FlexSeparator,
  FlexSpan,
  FlexText,
  FlexVideo,
} from '../../src/infrastructure/integrations/line/messaging/messages/flex/components/protocol.ts'
import type {
  ImagemapMessage,
  ImagemapAction,
  MessageImagemapAction,
  URIImagemapAction,
  ClipboardImagemapAction,
} from '../../src/infrastructure/integrations/line/messaging/messages/imagemap/protocol.ts'
import type {
  TemplateMessage,
  Template,
  ButtonsTemplate,
  ConfirmTemplate,
  CarouselTemplate,
  ImageCarouselTemplate,
} from '../../src/infrastructure/integrations/line/messaging/messages/template/protocol.ts'
import type {
  PartnerNotificationProtocol,
  PartnerModuleProtocol,
  PartnerAttachProtocol,
  PartnerShopProtocol,
} from '../../src/infrastructure/integrations/line/messaging/partner/protocol.ts'
import type {
  RichMenuProtocol,
  RichMenuImageProtocol,
} from '../../src/infrastructure/integrations/line/messaging/rich-menu-protocol.ts'
import type { RoomProtocol } from '../../src/infrastructure/integrations/line/messaging/room/protocol.ts'
import type { UserProtocol } from '../../src/infrastructure/integrations/line/messaging/user/protocol.ts'
import type { WebhookAdministrationProtocol } from '../../src/infrastructure/integrations/line/messaging/webhook/protocol.ts'
import type { LiffAdministrationProtocol } from '../../src/infrastructure/integrations/line/mini-app/admin-protocol.ts'

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
type Assert<T extends true> = T
type Operations<T> = Exclude<keyof T, `${string}WithHttpInfo`>
type MessagingProtocols = BotProtocol &
  UserProtocol &
  GroupProtocol &
  RoomProtocol &
  CouponProtocol &
  AggregationProtocol &
  ChatDisplayProtocol &
  DeliveryProtocol &
  WebhookAdministrationProtocol &
  RichMenuProtocol &
  PartnerNotificationProtocol

/** Compile-time checks against the installed official SDK; no network or runtime client is created. */
export type LineProtocolCoverage = [
  Assert<Equal<Operations<messagingApi.MessagingApiClient>, keyof MessagingProtocols>>,
  Assert<
    Equal<
      Operations<messagingApi.MessagingApiBlobClient>,
      keyof (MessageContentProtocol & RichMenuImageProtocol)
    >
  >,
  Assert<Equal<Operations<manageAudience.ManageAudienceClient>, keyof AudienceProtocol>>,
  Assert<Equal<Operations<manageAudience.ManageAudienceBlobClient>, keyof AudienceUploadProtocol>>,
  Assert<Equal<Operations<insight.InsightClient>, keyof InsightProtocol>>,
  Assert<
    Equal<Operations<channelAccessToken.ChannelAccessTokenClient>, keyof ChannelTokenProtocol>
  >,
  Assert<Equal<Operations<liff.LiffClient>, keyof LiffAdministrationProtocol>>,
  Assert<Equal<Operations<moduleOperation.LineModuleClient>, keyof PartnerModuleProtocol>>,
  Assert<Equal<Operations<moduleAttach.LineModuleAttachClient>, keyof PartnerAttachProtocol>>,
  Assert<Equal<Operations<shop.ShopClient>, keyof PartnerShopProtocol>>,
  Assert<Equal<Message, messagingApi.Message>>,
  Assert<
    Equal<
      Message,
      | TextMessage
      | TextMessageV2
      | StickerMessage
      | ImageMessage
      | VideoMessage
      | AudioMessage
      | LocationMessage
      | ImagemapMessage
      | TemplateMessage
      | FlexMessage
      | CouponMessage
    >
  >,
  Assert<
    Equal<
      Action,
      | PostbackAction
      | MessageAction
      | URIAction
      | DatetimePickerAction
      | CameraAction
      | CameraRollAction
      | LocationAction
      | RichMenuSwitchAction
      | ClipboardAction
    >
  >,
  Assert<Equal<FlexContainer, FlexBubble | FlexCarousel>>,
  Assert<
    Equal<
      FlexComponent,
      | FlexBox
      | FlexButton
      | FlexFiller
      | FlexIcon
      | FlexImage
      | FlexSeparator
      | FlexSpan
      | FlexText
      | FlexVideo
    >
  >,
  Assert<
    Equal<Template, ButtonsTemplate | ConfirmTemplate | CarouselTemplate | ImageCarouselTemplate>
  >,
  Assert<
    Equal<ImagemapAction, MessageImagemapAction | URIImagemapAction | ClipboardImagemapAction>
  >,
  Assert<Equal<Event, webhook.Event>>,
  Assert<
    Equal<
      Event,
      | AccountLinkEvent
      | ActivatedEvent
      | BeaconEvent
      | BotResumedEvent
      | BotSuspendedEvent
      | DeactivatedEvent
      | PnpDeliveryCompletionEvent
      | FollowEvent
      | JoinEvent
      | LeaveEvent
      | MemberJoinedEvent
      | MemberLeftEvent
      | MembershipEvent
      | MessageEvent
      | MessageEditedEvent
      | ModuleEvent
      | PostbackEvent
      | UnfollowEvent
      | UnsendEvent
      | VideoPlayCompleteEvent
    >
  >,
]
