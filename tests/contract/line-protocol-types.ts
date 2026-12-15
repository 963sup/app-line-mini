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
  CameraAction,
  CameraRollAction,
  ClipboardAction,
  DatetimePickerAction,
  LocationAction,
  MessageAction,
  PostbackAction,
  RichMenuSwitchAction,
  URIAction,
} from '../../src/infrastructure/integrations/line/messaging/actions/protocol.ts'
import type {
  AudienceProtocol,
  AudienceUploadProtocol,
} from '../../src/infrastructure/integrations/line/messaging/audience/protocol.ts'
import type { BotProtocol } from '../../src/infrastructure/integrations/line/messaging/bot/protocol.ts'
import type {
  ChatDisplayProtocol,
  MessageContentProtocol,
} from '../../src/infrastructure/integrations/line/messaging/content/protocol.ts'
import type { CouponProtocol } from '../../src/infrastructure/integrations/line/messaging/coupon/protocol.ts'
import type { DeliveryProtocol } from '../../src/infrastructure/integrations/line/messaging/delivery/protocol.ts'
import type {
  AccountLinkEvent,
  ActivatedEvent,
  BeaconEvent,
  BotResumedEvent,
  BotSuspendedEvent,
  DeactivatedEvent,
  Event,
  FollowEvent,
  JoinEvent,
  LeaveEvent,
  MemberJoinedEvent,
  MemberLeftEvent,
  MembershipEvent,
  MessageEditedEvent,
  MessageEvent,
  ModuleEvent,
  PnpDeliveryCompletionEvent,
  PostbackEvent,
  UnfollowEvent,
  UnsendEvent,
  VideoPlayCompleteEvent,
} from '../../src/infrastructure/integrations/line/messaging/events/protocol.ts'
import type { GroupProtocol } from '../../src/infrastructure/integrations/line/messaging/group/protocol.ts'
import type {
  AggregationProtocol,
  InsightProtocol,
} from '../../src/infrastructure/integrations/line/messaging/insight/protocol.ts'
import type {
  AudioMessage,
  CouponMessage,
  ImageMessage,
  LocationMessage,
  Message,
  StickerMessage,
  TextMessage,
  TextMessageV2,
  VideoMessage,
} from '../../src/infrastructure/integrations/line/messaging/messages/components/protocol.ts'
import type { FlexBubble } from '../../src/infrastructure/integrations/line/messaging/messages/flex/bubble.ts'
import type { FlexCarousel } from '../../src/infrastructure/integrations/line/messaging/messages/flex/carousel.ts'
import type {
  FlexContainer,
  FlexMessage,
} from '../../src/infrastructure/integrations/line/messaging/messages/flex/message.ts'
import type {
  FlexBox,
  FlexButton,
  FlexComponent,
  FlexFiller,
  FlexIcon,
  FlexImage,
  FlexSeparator,
  FlexSpan,
  FlexText,
  FlexVideo,
} from '../../src/infrastructure/integrations/line/messaging/messages/flex/components/protocol.ts'
import type {
  ClipboardImagemapAction,
  ImagemapAction,
  ImagemapMessage,
  MessageImagemapAction,
  URIImagemapAction,
} from '../../src/infrastructure/integrations/line/messaging/messages/imagemap/protocol.ts'
import type {
  ButtonsTemplate,
  CarouselTemplate,
  ConfirmTemplate,
  ImageCarouselTemplate,
  Template,
  TemplateMessage,
} from '../../src/infrastructure/integrations/line/messaging/messages/template/protocol.ts'
import type {
  PartnerAttachProtocol,
  PartnerModuleProtocol,
  PartnerNotificationProtocol,
  PartnerShopProtocol,
} from '../../src/infrastructure/integrations/line/messaging/partner/protocol.ts'
import type {
  RichMenuImageProtocol,
  RichMenuProtocol,
} from '../../src/infrastructure/integrations/line/messaging/rich-menu-protocol.ts'
import type { RoomProtocol } from '../../src/infrastructure/integrations/line/messaging/room/protocol.ts'
import type { UserProtocol } from '../../src/infrastructure/integrations/line/messaging/user/protocol.ts'
import type { WebhookAdministrationProtocol } from '../../src/infrastructure/integrations/line/messaging/webhook/protocol.ts'
import type { LiffAdministrationProtocol } from '../../src/infrastructure/integrations/line/mini-app/admin-protocol.ts'

type Equal<TLeft, TRight> = [TLeft] extends [TRight]
  ? [TRight] extends [TLeft]
    ? true
    : false
  : false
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
