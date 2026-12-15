# LINE 整合架構

LINE MINI App 與 LINE Official Account 是兩個進入同一套業務能力的介面。MINI App 由 TanStack 路由承載網頁，用 LIFF 啟動與取得 LINE 憑證。Official Account 由 Messaging API 收送聊天室事件與訊息。兩邊的 LINE 身分在伺服器經 Account 對應到 Firebase UID，資源授權由業務用例套用 IAM 決策。`AGENTS.md` · [LINE 平台接點](../../../../docs/architecture/line-platform-overview.svg) · [架構圖面索引](../../../../docs/architecture/README.md)

## 現行入口與操作

`messaging/webhook` 驗簽及解析，`messaging/group` 轉換群組事件，`messaging/inbox` 與 `messaging/delivery` 保存及傳遞工作，`messaging/rich-menu` 管理選單。登入與啟動分別由 `login`、`authentication` 和 `mini-app` 的具名入口提供。群組綁定見 [Account](../../../contexts/account/CONTEXT.md#渠道綁定與交互)，打卡結果見 [Repository](../../../contexts/repository/CONTEXT.md)。

[使用者與平台設定手冊](../../../../docs/development/line.md)涵蓋 Console、環境變數、操作步驟與驗收。若 Webhook 遭拒，優先核對原始本文與 Messaging Channel secret；若 LINE 身分無法對應，核對 Provider、Channel 與 Account 註冊。擴充時依下方契約查現有入口及測試，規格型別可先準備，只有交付實際用例時才增加 Runtime Adapter。

目標分層與採納條件見 [變更與驗收](../../../../docs/development/architecture.md#變更與驗收)。

## 預先建立的官方協定型別

平台規格完整性是 LINE Integration 的準備責任，不表示業務已接線。依官方文件及鎖定 SDK 的公開匯出，在既有能力目錄安置純型別協定：使用原生 type alias 或 Pick，不重寫 SDK 模型、不建立第二份 HTTP Client、不產生網路請求或擴大授權。此類檔案可在尚無產品消費者時預先建立，並由 [型別覆蓋驗證](../../../../tests/contract/line-protocol-types.ts) 消費；有實際用例及對應平台資格時，才增加 Runtime Adapter、Context 接線與操作驗收。

| 能力                                | 官方協定型別入口                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Channel Access Token                | [authentication](authentication/protocol.ts)                                                                                                                                                                                                                                                                                                                                 |
| Message、Quick Reply、Sender、Emoji | [messages/components](messaging/messages/components/protocol.ts)                                                                                                                                                                                                                                                                                                             |
| Flex                                | [Message / Container / Styles](messaging/messages/flex/message.ts)、[Bubble](messaging/messages/flex/bubble.ts)、[Carousel](messaging/messages/flex/carousel.ts)、[Components](messaging/messages/flex/components/protocol.ts)                                                                                                                                               |
| Template、Imagemap、Action          | [Template](messaging/messages/template/protocol.ts)、[Imagemap](messaging/messages/imagemap/protocol.ts)、[Action](messaging/actions/protocol.ts)                                                                                                                                                                                                                            |
| Webhook                             | [Event](messaging/events/protocol.ts)、[Endpoint administration](messaging/webhook/protocol.ts)                                                                                                                                                                                                                                                                              |
| Messaging API 傳送與管理            | [Delivery](messaging/delivery/protocol.ts)、[Content](messaging/content/protocol.ts)、[Bot](messaging/bot/protocol.ts)、[User](messaging/user/protocol.ts)、[Group](messaging/group/protocol.ts)、[Room](messaging/room/protocol.ts)                                                                                                                                         |
| Audience、Insight、Coupon           | [Audience](messaging/audience/protocol.ts)、[Insight](messaging/insight/protocol.ts)、[Coupon](messaging/coupon/protocol.ts)                                                                                                                                                                                                                                                 |
| Rich Menu                           | [規格型別](messaging/rich-menu-protocol.ts)（刻意置於正式發布輸入路徑外）                                                                                                                                                                                                                                                                                                    |
| Partner 限定能力                    | [Partner](messaging/partner/protocol.ts)（型別預留；未授權或未接線不啟用）                                                                                                                                                                                                                                                                                                   |
| LIFF Server                         | [Administration](mini-app/admin-protocol.ts)                                                                                                                                                                                                                                                                                                                                 |
| LIFF Browser                        | [Environment](mini-app/environment-protocol.ts)、[Session](mini-app/session-protocol.ts)、[Messages](mini-app/message-protocol.ts)、[Profile](mini-app/common-profile/protocol.ts)、[Friendship](mini-app/friendship/protocol.ts)、[Navigation](mini-app/navigation/protocol.ts)、[Shortcut](mini-app/shortcut/protocol.ts)、[IAP SDK](mini-app/in-app-purchase/protocol.ts) |

型別覆蓋驗證由 `pnpm typecheck` 編譯，逐一核對鎖定 Bot SDK 的十個 API Client 公開操作（同一 operation 的 WithHttpInfo 變體不另建入口）、Message、Action、Flex Container／Component、Template、Imagemap Action、Webhook Event 的完整 union。SDK 規格升級造成的新增或移除會使對應覆蓋檢查失敗，須查證後更新。LIFF browser 依本庫已採用及預留的公開能力分類，型別不保證方法在實際環境可用；尚無 SDK 型別的 Login OAuth/OIDC、MINI App Server HTTP（包括 IAP）、Quick-fill 等依下方官方規格及既有 Adapter 查閱，不宣稱已完整實作。SDK 中存在的內部或停用功能不視為公開能力。

只有純型別的 `protocol.ts` 不參與執行期載入，不能替代 Payload 驗證、正式平台驗證、授權、傳送期限、重送、Service Message token rotation 或其他既有協定約束。各能力的實作與接線狀態仍以下方矩陣為權威；不因型別檔案存在而把待辦改成已交付。

## 能力、限制與實作矩陣

「SDK」指鎖定版本的官方套件（Bot SDK 11.4.0、LIFF 2.32.0）；HTTP 表示可採官方協定。測試欄是可查閱的本庫案例範圍，不表示本輪已執行或真機通過。「待」表示該能力在目前來源未見專用實作、正式呼叫或對應案例；同列只對點名的子集主張覆蓋。每次擴充應更新該列及下方接線證據。[SDK 原始碼](https://github.com/line/line-bot-sdk-nodejs) · [官方 OpenAPI](https://github.com/line/line-openapi) · [鎖檔](../../../../pnpm-lock.yaml)

| 官方能力與操作歸屬                                                                                                                                 | SDK／協定                                                     | 本庫封裝                                     | 正式接線                                | 測試證據／待辦                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------- |
| 共用憑證：Channel token v2.1、stateless、短期 token 的發行、查驗、撤銷依類型適用；長期 token 由 Console 核發                                       | Channel Access Token client／HTTP                             | 客戶端工廠                                   | 工廠待接                                | line-api-contract 涵蓋發行、查驗、key discovery、撤銷；正式輪替待驗                 |
| Login：授權碼、state、PKCE、交換、更新、查驗、撤銷、UserInfo、ID token、profile、friendship                                                        | OAuth/OIDC HTTP；LIFF 登入另屬 LIFF                           | ID token 查驗；Service Message 使用 UserInfo | Firebase token 交換                     | line-auth；獨立 Web Login 流程待建                                                  |
| Webhook 驗簽、事件分派、重送；端點 URL 設定、讀取、測試                                                                                            | webhook 型別、驗簽、Messaging client                          | 入站、事件選擇、Inbox                        | Webhook route、worker                   | webhook；模擬器測 endpoint 設定與讀取；正式管理待接                                 |
| 表示：11 種 Message、Quick Reply、Action、Flex、Template、Imagemap                                                                                 | messagingApi 型別                                             | 確認回覆、Flex bubble、選單 actions          | 註冊確認、選單                          | webhook、rich-menu-publish；其他依使用點驗證                                        |
| 傳輸：reply、push、multicast、narrowcast（含進度）、broadcast、五種驗證端點、配額與已送數                                                          | MessagingApiClient                                            | reply、outbox push                           | worker、群組通知                        | webhook、line-group-notifications；模擬器另測五種派送、額度、narrowcast 進度        |
| 訊息內容、預覽、影音轉碼狀態；已讀與 loading                                                                                                       | Blob client、Messaging client                                 | 群聊媒體與已讀各有具名 Adapter               | Conversation 媒體下載、已讀依事件 token | line-api-contract 涵蓋下載、預覽、轉碼、loading 與已讀；預覽與 loading 正式入口待接 |
| 使用者 profile、followers、link token、OA 會員方案／訂閱；bot 資訊；group／room 摘要（group）、人數、成員 ID、成員 profile、離開                   | Messaging client                                              | 群組事件正規化、bot 資訊呼叫                 | 群組識別、註冊核對 bot                  | 群組整合；模擬器測 followers、成員、link token；OA 訂閱待                           |
| Audience 上傳／追加、點擊與曝光再行銷、共享與管理；Insight 派送、粉絲、人口、互動、彙總單位、Rich Menu 統計                                        | Manage Audience、Insight、Messaging clients 依 operation 分工 | 待                                           | 待                                      | line-api-contract 涵蓋 audience CRUD／上傳與部分 Insight；其他統計待                |
| Coupon 建立、查詢、列舉、停用；傳送 Coupon Message                                                                                                 | Messaging client 與 CouponMessage                             | 待                                           | 待                                      | 待；管理操作與訊息表示分開                                                          |
| Rich Menu 定義、圖片、Alias、預設、個人／批次綁定、進度與驗證                                                                                      | Messaging／Blob clients                                       | 版型、產圖、管理、發布                       | CLI、CI、編輯器                         | publish、render、browser；模擬器另測個人與批次操作；個人綁定不得用作註冊投影        |
| LIFF 初始化、環境、context、登入、scope、profile、好友、視窗、訊息、分享、掃碼、永久連結、plugin、語言、捷徑；Server API 列舉、增修、刪除 LIFF app | Browser LIFF；Server LIFF client                              | init、session、分享／送訊、管理工廠          | MINI App 啟動與登入                     | line-adapters 測分享、line-api-contract 測 LIFF 管理；其餘瀏覽器操作與管理待接      |
| MINI App Service Message：取得通知 token、依模板傳送並輪替 token                                                                                   | HTTP                                                          | client、通知 session                         | 本地契約／模擬器                        | line-api-contract；正式入口待接                                                     |
| MINI App Quick-fill、IAP、加好友提示、分享、永久連結、捷徑                                                                                         | LIFF／官方 plugin；IAP server HTTP                            | 目前僅共用 LIFF 及 MINI App URL              | 啟動導流                                | 商品、支付回呼、Quick-fill 等待實作                                                 |
| MINI App 內建 action button、custom path、同意簡化、審核／發布、與 OA／Business Manager 連結、廣告及付款整合                                       | 平台 UI、Console、個別產品／供應商                            | 依申請開通                                   | 專案實際資格需查 Console                | 設定驗收與真機紀錄；無公開操作的項目不建 client                                     |

完整操作索引按上述歸屬追蹤。Messaging 的通知型訊息（電話號碼／模板）及其統計、partner module 的 attach／detach、standby 事件、Shop 等 SDK 表面須另核對合作資格與專屬契約；一般 OA Scaffold 不啟用。Login 的網頁授權、原生 iOS／Android SDK、LIFF browser 是不同執行環境；本 TypeScript 專案只承擔 web/server。瀏覽器剪貼簿、地理位置與相機如直接使用 Web API，由使用者介面及瀏覽器權限處理。[Messaging API](https://developers.line.biz/en/reference/messaging-api/) · [Login](https://developers.line.biz/en/reference/line-login/) · [LIFF](https://developers.line.biz/en/reference/liff/) · [LIFF Server](https://developers.line.biz/en/reference/liff-server/) · [MINI App API](https://developers.line.biz/en/reference/line-mini-app/) · [MINI App 功能與營運](https://developers.line.biz/en/docs/line-mini-app/)

### Channel、地區與版本

- 登入的 Channel ID、簽發身分與 token 的 audience 須一致。Messaging Channel Secret 驗簽、Messaging Access Token 發訊、Login Channel 憑證管理 LIFF、MINI App 憑證發 Service Message。各自取用設定；禁止以名稱相似或同 Provider 為由混用 token。
- 追蹤者與聊天室成員 ID 清單受官方帳號種類／資格限制。Audience、OA Membership、Coupon、Insight、通知型訊息須核對目標地區、方案、權限及資料門檻；API 回應空集合、403、404 的含義按各 operation 解讀。[Messaging API 限制](https://developers.line.biz/en/reference/messaging-api/)
- LIFF 依執行環境、OS、LINE 與 SDK 版本、scope、手勢及 `isApiAvailable` 決定操作是否可用。共用層提供環境資訊，產品處理不可用或使用者取消。Quick-fill 介面目前僅支援日文，需 verified MINI App、另行申請 scopes、官方 plugin 與 LIFF ≥ 2.19；`getDummy` 僅供開發。Service Message 要求核可用途／模板，區分 developing、review、published Channel。[Quick-fill](https://developers.line.biz/en/docs/line-mini-app/quick-fill/overview/) · [Service Message](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/)
- IAP 服務地區及經營者所在地須為日本、使用者綁日本電話、LINE ≥ 15.6、LIFF ≥ 2.26 且在 LIFF browser 開啟。正式服務需 verified；未驗證限 Developing／Review。Client 取商品／同意／付款，Server 預約、驗簽購買或退款 webhook、查歷史；訂單、授予商品與退款一致性由業務 Context 持有。[IAP 使用條件](https://developers.line.biz/en/docs/line-mini-app/in-app-purchase/overview/)

## 物件與相容性

| 表示／載體              | 可組合內容                                                                                             | 驗證重點                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 出站 Message            | text、textV2、sticker、image、video、audio、location、imagemap、template、flex、coupon                 | 用 `messagingApi.Message` discriminated union；進站 file、編輯事件等另用 webhook 型別。quoteToken、emoji、mention/substitution 僅加到支援的訊息欄位 |
| Message 附加資料        | quickReply items、sender、引用 token；textV2 substitution 支援 emoji／mention                          | 依 message 子型別及操作驗證。Reply／push 的 Message 與 LIFF sendMessages／shareTargetPicker 各有自己的支援子集                                      |
| Template                | buttons、confirm、carousel、image_carousel                                                             | 逐模板檢查 action 欄位、按鈕數量、label、altText 與圖片；confirm 固定兩個選項                                                                       |
| Flex Message            | bubble 或 carousel；bubble 區塊包含 box、button、image、video、icon、text、span、separator 等          | altText；span 置於 text、icon 用 baseline 排版、video 用 hero 並提供替代內容；filler 已棄用，讀取既有表示時保留                                     |
| Imagemap                | 專用 area、message／uri／clipboard ImagemapAction、可選 video 與外部連結                               | 座標與 baseSize 一致；URI 欄位依 Imagemap 模型，與一般 URIAction 有別                                                                               |
| Quick Reply             | postback、message、URI、datetimepicker、camera、cameraRoll、location、clipboard 依官方 action 支援載體 | 相機、相簿、位置為 quick reply 專用；按鈕顯示與功能須驗手機版本                                                                                     |
| Rich Menu               | area + postback、message、URI、datetimepicker、richmenuswitch、clipboard 依 action 規格                | 切換限定 rich menu，alias 要存在；URI 直接導頁，postback 才能進入聊天處理                                                                           |
| Template／Flex 的互動欄 | 一般 postback、message、URI、datetimepicker、clipboard 依具體 property 規格                            | SDK 的寬型別不保證所有容器皆接受；差異以該元件的 action 與 label 限制驗收                                                                           |

| Message 型別                        | Bot reply／push 等五種派送   | LIFF sendMessages  | LIFF shareTargetPicker |
| ----------------------------------- | ---------------------------- | ------------------ | ---------------------- |
| text、image、video、audio、location | 支援                         | 支援               | 支援                   |
| sticker                             | 支援                         | 支援               | 未列入                 |
| template、flex                      | 支援                         | 支援，依 LIFF 限制 | 支援，依 LIFF 限制     |
| textV2、imagemap、coupon            | 依該型別、平台資格及驗證端點 | 未列入             | 未列入                 |

LIFF 每次最多五則；text 不帶 emojis 或 quoteToken，video 不帶 trackingId。Template／Flex 的互動遵循該方法的 URI action 限制。LIFF 的傳送者是使用者，勿套用 Bot retry key 或把分享視為已知收件者。[sendMessages](https://developers.line.biz/en/reference/liff/#send-messages) · [shareTargetPicker](https://developers.line.biz/en/reference/liff/#share-target-picker)

| 入站事件族                                | 來源／先決條件                                                           | 分派結果                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| message、messageEdited、unsend            | user／group／room；可能缺使用者 ID，內容依 message.type 窄化             | 按 text、postback、一般訂閱等實際契約選擇處理器；unsend 用 messageId |
| follow、unfollow、accountLink、membership | 個人與 OA 關係；綁定有 nonce/result，membership 為 OA 訂閱               | 轉換成具名事件，Context 決定業務結果                                 |
| join、leave、memberJoined、memberLeft     | group／room；事件來源與成員資料分別解析                                  | 更新聊天室生命周期；不可把 groupId 當 userId                         |
| postback、beacon、videoPlayComplete       | 互動、Beacon 或有 trackingId 的影片；依事件讀 data、params 或 trackingId | 入站值視為不可信，只分派已登記操作；replyToken 及 mode 逐事件判斷    |
| 模組啟停及通知型訊息完成事件              | 官方 partner／專屬 Channel                                               | 專屬 ingress／契約才登記；IAP webhook 由 MINI App 驗簽及分派         |

[Message 與 Action 物件規格](https://developers.line.biz/en/reference/messaging-api/#message-objects) · [Webhook Event Objects](https://developers.line.biz/en/reference/messaging-api/#webhook-event-objects) · [Flex 元件](https://developers.line.biz/en/docs/messaging-api/flex-message-elements/)

## 擴充契約與公開入口

| 階段     | 負責位置與輸入 → 輸出                                                                         | 完成條件                                                                                                            |
| -------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Create   | messages 或 actions，以必要值產生官方 SDK 的特定子型別                                        | 需要建構／轉換才抽函式；無 I/O，保留 discriminator                                                                  |
| Compose  | message components、template、imagemap 或 flex 將合法子物件合成 Message；Context 提供業務內容 | 組合器只接受該容器支援的子型別，測合法、缺必填及越界                                                                |
| Validate | 邊界驗證不可信輸入；server 依 delivery 種類選用官方 validate endpoint                         | 型別、結構、語境與平台驗證分層；保留原始錯誤及安全診斷                                                              |
| Deliver  | Composition 注入 client、資格與工作，delivery 接受收件者、完整訊息及適用的 token／retry key   | 收件、業務成功、API 接受、結果未明分開記錄；reply token 有效期短且一次使用，僅在支援的 endpoint 重送相同 retry key  |
| Extend   | 新增一個事件、載體或 API 操作，先指明 owner、官方 operation、執行環境與使用案例               | 新 action 增補載體表；新 event 驗 source/mode、重送與缺欄；新傳輸操作驗證拒絕與部分失敗。更新狀態矩陣及正式入口證據 |

純表示可由 browser/server 共用；`.server.ts` 才可匯入憑證、Node client、通知 session 或工作儲存。Browser LIFF 延遲載入；MINI App（含 LIFF adapters）→ 官方 SDK；Login → 共用 authentication；Messaging → client/config 或純物件。根 `index.ts` 僅匯出可共用契約，禁止透過 barrel 轉出 server。App／Context Adapter 消費平台契約；Integration 不反向匯入 Account、IAM、Repository 或 App。SDK 已定義的 interface、HTTP client、OAuth 與 retry 支援應優先重用，不另建全域 registry、base class 或通用 Message DSL。

## 目錄責任與執行環境

| 位置                                                                                             | 執行環境及實際責任                                                                                                                                        |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`index.ts`](index.ts)                                                                           | 瀏覽器與伺服器共用入口，匯出 URL、分享、送訊、工作階段映射及聊天 TXT 解析等共用 adapter；SDK 初始化與 server client 直接匯入。                            |
| [`config/`](config/)                                                                             | 伺服器讀取環境變數。LINE HTTP 客戶端預設使用官方端點，測試可啟用受限的 loopback 模擬站。                                                                  |
| [`authentication/`](authentication/)                                                             | 伺服器提供共用 ID Token 驗證，以原生 `fetch` 呼叫 LINE Login API。`channel-token.server.ts` 提供 SDK Channel Token 客戶端工廠，現有正式入口未匯入該工廠。 |
| [LINE Login](login/)                                                                             | Login 擁有 Channel 設定及 UserInfo；LIFF 管理端使用 Login Channel 憑證。                                                                                  |
| [`mini-app/`](mini-app/)                                                                         | LIFF 初始化、工作階段、分享、送訊、管理端 client、官方入口 URL，以及 Service Message HTTP 協定和通知 Session；browser/server 依具名入口隔離。             |
| [Messaging runtime](messaging/runtime-client.server.ts) · [管理 SDK](messaging/client.server.ts) | 正式執行中的 Messaging 操作採有界原生 HTTP；Rich Menu 管理及發布沿用原生 SDK。兩者使用 Messaging Channel 憑證及既有受限模擬 origin。                      |
| [`messaging/webhook/`](messaging/webhook/)                                                       | Node HTTP 入站。驗簽、解析 envelope，並將群組或多人聊天指向 Bot 的文字正規化後交給事件選擇與回呼。                                                        |
| [`messaging/events/`](messaging/events/) · [`group/`](messaging/group/README.md)                 | 依聊天室選擇事件及持久化工作，也轉換群組互動、群聊收回與內容事件。群聊媒體與摘要傳輸見群組 Adapter 文件。                                                 |
| [`messaging/chat/`](messaging/chat/) · [`inbox/`](messaging/inbox/)                              | Node worker 領取命令並執行已注入的處理器；聊天 TXT 解析為獨立 browser adapter。收件匣以 Firestore 保存命令與 reply 狀態、租約及重送資料。                 |
| [`messaging/delivery/`](messaging/delivery/)                                                     | 傳送 reply token 對應的即時回覆，或從 Firestore outbox 執行可重送的推播；發送資格由呼叫端注入。                                                           |
| [`messaging/messages/`](messaging/messages/)                                                     | 以 LINE SDK 型別建立確認及 Flex 訊息表示。事件選擇會使用確認訊息，業務文案由登記的呼叫端提供。                                                            |
| [`messaging/rich-menu/`](messaging/rich-menu/)                                                   | 共用版型與 LINE Actions、Node 圖片渲染及管理發布。編輯與預覽由 [App Feature](../../../app/features/rich-menu/index.ts) 提供。                             |

版本以 [pnpm 鎖檔](../../../../pnpm-lock.yaml) 為準。`@line/liff` 是 Browser LIFF SDK。`@line/bot-sdk` 提供伺服器的 Messaging API、Webhook 驗簽、LIFF Server 與 Channel Token 客戶端；訊息及事件模組也使用它的型別。`@line/liff-mock` 由 [本機 Mock](../../../../mocks/line/mini-app/init-mock.ts) 載入。MINI App Service Message 走 [官方 HTTP 契約](https://developers.line.biz/en/reference/line-mini-app/)，Rich Menu 伺服器渲染使用 Satori 與 resvg。[LINE Bot SDK](https://github.com/line/line-bot-sdk-nodejs) · [LIFF SDK 參考](https://developers.line.biz/en/reference/liff/)

## 真實依賴與信任邊界

| 邊界                                            | 本庫接線                                                                                                                                                                                                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App Route → Composition                         | TanStack Server Routes 接收外部 HTTP，Composition 串起 LINE、Firebase 和 Context 的公開入口。瀏覽器的 Rich Menu 編輯頁透過 Server Function 呼叫 PNG 渲染。                                                                                        |
| Adapter → Application → Domain                  | Account 管理 LINE 身分對應與帳戶、IAM 提供資源授權決策、Repository 提供資源狀態與 `IssueClosed` 事件、Account 管理群組綁定，Repository 保存打卡結果，Content 管理群聊收集與人工確認，Repository 判定派送資格。各 Context 的用例與政策使用自己的契約。 |
| Composition → Integration → SDK／Infrastructure | Composition 注入 Firestore、交易、事件處理器和派送資格。LINE Integration 維護平台憑證、協定、工作狀態及傳輸。命令處理器使用 Infrastructure 的租約心跳，Firestore 交易範圍接線由 Firebase Integration 提供。                                       |
| Browser → 應用伺服器                            | Browser 可取得 LIFF ID、LINE 身分憑證及 Firebase 使用者憑證。伺服器核對請求、驗證憑證並解析 UID，業務操作再以該 UID 授權。LINE Channel 密鑰、Admin SDK 和通知 token 留在伺服器。                                                                  |
| LINE → Webhook                                  | Signed body 以 Messaging Channel secret 驗證傳輸來自 LINE，實際聊天室來源、操作者身分與業務資格分別從事件、帳戶及用例解析。Webhook 的 `destination` 是收件 Bot user ID。                                                                          |

LINE 生產模組的依賴方向朝平台 SDK、基礎工具及同層能力。Rich Menu Feature 在 App 層組合 shadcn 元件；LIFF 有受建置條件控制的開發用 Mock 匯入。各 Context 的政策和 App 的案例接線由消費端透過公開入口提供。[App 組裝](../../../bootstrap/README.md) · `../../../contexts/AGENTS.md` · [Infrastructure](../../README.md) · [瀏覽器輸出驗收](../../../../docs/development/vite.md#建置與驗收)

## MINI App、LIFF 與 LINE Login

1. `miniAppUrl` 依公開配置組出 MINI App 或 LIFF 網址。LINE 導向應用端點後，由 [Mini App 路由](../../../app/layouts/mini-app/mini-app-route.tsx) 保留應用目的地並掛載 [MiniAppAccess](../../../app/features/iam/authorization/mini-app-access.tsx)。LINE 的 LIFF URL 導向及 `liff.state` 處理由 SDK 及平台契約定義。
2. `MiniAppAccess` 掛載後觸發 [瀏覽器工作階段接線](../../../app/features/iam/identity/mini-app-session.ts)，先等 Firebase Auth 恢復狀態並嘗試續用工作階段。需要 LINE 登入時才呼叫 [`miniAppSdk`](mini-app/initialize.ts) 動態載入 SDK：正式環境使用 LIFF ID 與 `withLoginOnExternalBrowser`，本機走 Mock。初始化共用一次 Promise，失敗時清除該 Promise，下一次呼叫可重新初始化。
3. [`sessionFromLiff`](mini-app/session.ts) 讀取登入狀態和 ID Token。瀏覽器將 ID Token 送到 [`POST /api/firebase-token`](../../../routes/api/firebase-token/route.ts)。[交換入口](../../../bootstrap/operations/line-identity/line-firebase-token.server.ts) 驗證同源、方法和輸入。LINE Login 驗證器用 Channel ID 呼叫 `POST /oauth2/v2.1/verify`，核對 issuer、audience、期限和 subject，傳入 nonce 時也會核對。
4. [Account 身分接線](../../../bootstrap/operations/account/line-identity.server.ts) 依已註冊且有效的 LINE 身分核發 Firebase Custom Token。瀏覽器登入 Firebase 後，用 Firebase ID Token 呼叫 [`POST /api/firebase-session`](../../../routes/api/firebase-session/route.ts) 建立伺服器工作階段。介面顯示以 Firebase UID 為準，登出清除 Firebase session 與瀏覽器 Auth 狀態。

[分享](mini-app/sharing.ts)與[聊天室送訊](mini-app/messaging.ts)各自處理 SDK 的執行條件。前者應在使用者手勢期間觸發，關閉未確認時回報 `unconfirmed`。後者檢查 LIFF 內的登入、可用聊天室與 `chat_message.write`。這些是 LIFF 使用者操作，與伺服器以 Official Account 發送訊息的 API 分開。[公開網址分享](../../../app/features/account/public-address/) 僅在使用者點擊且 LIFF 已初始化、已登入並支援選擇器時呼叫分享 API。否則以 [LINE 文字分享網址](https://developers.line.biz/en/docs/messaging-api/using-line-url-scheme/) 開啟分享介面。未確認結果不自動補送。瀏覽器驗證連結，選擇器回應由本機契約測試覆蓋，真機交付待驗。[LIFF URL 開啟流程](https://developers.line.biz/en/docs/liff/opening-liff-app/) · [LINE Login ID Token 驗證](https://developers.line.biz/en/reference/line-login/#verify-id-token) · [MINI App 架構圖](../../../../docs/architecture/app-line-mini-architecture.svg)

### Service Message

[HTTP Client](mini-app/service-message/client.server.ts) 使用 MINI App Channel Access Token 向 `/message/v3/notifier/token` 交換 LIFF Access Token，並向 `/message/v3/notifier/send?target=service` 送出模板訊息。[Session 接線](mini-app/service-message/notification-sessions.server.ts) 先以 LINE UserInfo 比對 subject，將 session、剩餘次數與期限存入 `lineNotificationSessions`；派送先領取該 subject 的 session，再儲存 LINE 回傳的新 token 與額度。結果未確認時清除可重用 token 並保留 `uncertain` 狀態。應用目前沒有啟動或派送此 session 的正式路由或排程。[本機契約測試](../../../../tests/contract/line-api-contract.test.ts) · [LINE Service Messages](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/)

## Messaging API、Webhook 與聊天室

[`POST /api/line/webhook`](../../../routes/api/line/webhook/route.ts) → [`handleLineWebhook`](../../../bootstrap/operations/line-messaging/line-webhook.server.ts) → 驗簽原始位元組 → 解析 payload → 依聊天室與登記項目選擇事件 → 先保存排隊工作，再執行已讀、即時回覆及群組處理。HTTP 200 確認本次收件處理，對應的派送結果由各回覆或工作狀態記錄。[LINE Webhook 驗簽](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/) · [Messaging API 架構圖](../../../../docs/architecture/line-messaging-api-architecture.svg)

| 來源               | 正式接線                                                                                                                                                                                                                                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user` 個人聊天室  | [帳戶註冊](../../../bootstrap/operations/line-identity/line-account-registration.server.ts)處理「註冊」、顯示名稱與公開 ID。處理器確認來源 LINE user ID，且收件 Bot 與 API Client 相符，再交由 Account 建立或重讀已存在的 LINE 身分與帳戶。此案例用即時 reply；跨 Channel 對應 LINE user ID 時依 `AGENTS.md`確認 Provider。 |
| `group` 群組聊天室 | [群組事件](messaging/group/group-events.ts)處理提及 Bot 後的「查詢群組 ID」、已登記的群組指令及 Bot 離開事件。查詢由 App 解析現有 Account principal，Account 管理群組綁定與在席狀態。`/api/line/group-notifications` 的綁定或解除另經用例和 IAM 檢查。                                                                 |
| `room` 多人聊天室  | Webhook 解析與事件選擇可辨識此來源及指向 Bot 的文字。正式接線的群組識別、離開及綁定使用 `group`。                                                                                                                                                                                                                           |

一般命令／回覆工作由 [收件匣](messaging/inbox/inbox.server.ts) 寫到 `lineJobs`，以 destination 與 `webhookEventId` 去重。Node [worker 入口](../../../bootstrap/operations/line-messaging/line-worker-entry.server.ts) 分開執行 command、reply 與 outbox。命令工作依來源、事件與操作找回登記處理器，回覆工作沿原 reply token 執行；目前正式 Webhook 僅登記上述個人即時項目與明確的群組處理器。[LINE 收件事件](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) · [LINE 群組與多人聊天室](https://developers.line.biz/en/docs/messaging-api/group-chats/)

Repository 發布 `IssueClosed` → [App 事件接線](../../../bootstrap/events/repository-event-bus.server.ts) → Repository 檢查來源與綁定 → [群組通知組裝](../../../bootstrap/operations/line-messaging/line-group-notifications.server.ts) 在傳入的交易內將群組 push 與固定 retry key 保存到 `lineDeliveries`。Issue 操作後、worker 與排程可觸發同一 [派送入口](../../../bootstrap/operations/line-messaging/line-delivery.server.ts)，在送出前依當下綁定及 Repository 狀態重新檢查資格。outbox 沿用同一請求與 retry key，記錄 LINE 已接受、明確拒絕、待重試、過期或未確認；LINE 接受 API 請求後，實際送達仍由 LINE 平台決定。[排程入口](../../../routes/api/internal/retry-repository-events/route.ts) · [LINE API retry key](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/)

## Rich Menu

LINE 原生 Rich Menu 顯示於 Official Account 的一對一聊天。MINI App 內的 [`/rich-menu` 編輯頁](../../../app/pages/tools/rich-menu-route.tsx) 使用共用版型與畫稿預覽，並透過 [伺服器渲染](../../../bootstrap/operations/rich-menu/rich-menu-render.server.ts) 匯出 PNG。`rich-menu.json` 是編輯器與六格輸出的設定；[原生定義](messaging/rich-menu/native-menu.ts) 產生收合頁、展開頁及切換 Alias，並以 MINI App URL 作功能入口。

[操作 CLI](../../../../scripts/line/rich-menu.ts) 呼叫管理與發布模組。正式原生發布使用 [`publishNative`](messaging/rich-menu/publish-native.server.ts)，經 Messaging API 驗證定義、上傳圖片、切換 Alias 與預設，再清理並重新查詢可辨識的舊版。`publish-grid.server.ts` 的單張版型發布介面由契約測試使用。CLI 的手動建立與啟用走 `manage-menu.server.ts`。[Rich Menu 規則](messaging/rich-menu/AGENTS.md) · [發布工作流程](../../../../.github/workflows/rich-menu.yml) · [LINE Rich Menu](https://developers.line.biz/en/docs/messaging-api/rich-menus-overview/)

## 驗收入口

- 先跑 `pnpm check:architecture` 與 `pnpm typecheck`。瀏覽器／伺服器匯入有變更時，依 [Bundle 驗收](../../../../docs/development/vite.md#建置與驗收)檢查新產物。
- LINE Login、Messaging 和 Service Message 的協定用 [LINE Auth 測試](../../../../tests/contract/line-auth.test.ts)、[LINE API 契約](../../../../tests/contract/line-api-contract.test.ts)及 [Webhook 驗收](../../../../tests/integration/webhook.test.ts)。需要 Firestore 的測試由 [Firebase Emulator](../../../../docs/development/firebase.md#本機與驗收) 啟動，群組流程另跑 [群組通知整合測試](../../../../tests/integration/line-group-notifications.test.ts)。
- Rich Menu 執行 `pnpm verify:rich-menu`。LINE Console、Provider、真機導流及正式 Channel 發布，依 [LINE 本機與真機指南](../../../../docs/development/line.md) 在對應環境驗收。

瀏覽器的 [LINE 聊天記錄解析器](messaging/chat/chat-export.browser.ts) 只解析使用者選取的本機 TXT，不依賴服務端 SDK 或憑證。

Conversation 經已驗簽群組事件取得平台訊息 ID。政策核准後，服務端使用原生 Messaging API Data GET 經共用單次 HTTP 與有界本文讀取下載限量內容；外部媒體 URL 排除。來源解析、重送及真機驗收依[媒體操作指南](../../../../docs/development/line-conversation.md#讓群組附件進入人工把關)。

LINE Login 的 ID Token 驗證、UserInfo 與 MINI App notifier 非 SDK HTTP 接線共用 [upstream](../../http/request/upstream.server.ts) 的一次請求、禁止轉址及原有 5 秒期限。保留各協定的拒絕、失敗與未確認結果；ID Token 的 400/401 仍是明確憑證拒絕，而其他非成功狀態仍為 provider failure。Bot SDK、Webhook 原始位元組驗簽、Retry Key、Reply Token 及 Service Message token rotation 仍使用各自原生契約；不得將 LINE 接受請求視為接收者已收到訊息。 [LINE 驗證](../../../../tests/contract/line-auth.test.ts) · [平台協定](../../../../tests/contract/line-api-contract.test.ts)

[Retry Protocol](messaging/delivery/retry-protocol.server.ts) 統一 inline 與 durable push 的 24 小時 provider window、60 秒安全裕度與非空 accepted-request ID。HTTP 409 本身不構成接受證明，Reply Token 與 notifier token rotation 保留各自語意。[契約驗收](../../../../tests/contract/provider-boundaries.test.ts)

目前鎖定的 Bot SDK 11.4.0 公開 Client Config／FetchRequestConfig 不提供 AbortSignal、請求期限或 custom fetch。實際 runtime 的 [Messaging client](messaging/runtime-client.server.ts) 因此使用固定官方端點及既有 upstream HTTP 邊界：Push／Multicast／Narrowcast／Broadcast 15 秒，Reply／已讀／Bot Info 5 秒，[媒體 GET](messaging/group/conversation-content.server.ts) 20 秒。期限內取消實際 Fetch，不用 Promise.race 假取消。傳輸只接受 provider 2xx 或後續 409 帶接受證明，不把 unused success body 的解析當成派送必要條件；Bot Info 仍有界解析及核對 subject。逾時不能證明未送達，四種可重送方法必須原始 UUID key；Reply 不加 retry key。已領取的 Reply 若曾可能派送，後續 400 或過期只能標為 unconfirmed；未曾領取的新回覆可明確過期。 [原生契約](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/) · [Provider 驗收](../../../../tests/contract/provider-boundaries.test.ts) · [Webhook 驗收](../../../../tests/integration/webhook.test.ts)

管理型 Rich Menu、Channel Token 與 LIFF 管理 SDK 不進入已啟用的 runtime delivery；保留官方 SDK 的既有管理工作流與測試，不重造未接入的管理 API。SDK 的原生傳輸期限限制仍適用管理工作流，屬獨立發布授權與驗收範圍。本次不修改任何會觸發正式 Rich Menu 發布的輸入。[發布輸入](../../../../scripts/line/rich-menu-release-inputs.mjs)

LIFF SDK 在一個文件中依首次選定入口共用初始化；不同入口的明確提示拒絕混用，同文件導覽移除提示不改變身分。Google Maps 與 LIFF 的本機初始化、明確失敗及等待邊界見 [Browser 驗收](../../../../tests/browser/provider-boundaries.spec.ts)。
