# LINE 整合架構

MINI App 經 TanStack 路由與 LIFF 進入，Official Account 經 Messaging API 互動。兩者共用來源用例與 IAM 授權。`AGENTS.md`

## 現行入口與操作

[目錄與執行環境](#目錄責任與執行環境) · [Account 群組綁定](../../../contexts/iam/CONTEXT.md#渠道綁定與交互) · [群組打卡](messaging/group/README.md)

[使用者與平台設定手冊](../../../../docs/development/integrations/line/README.md)涵蓋 Console、環境變數、操作步驟與驗收。若 Webhook 遭拒，優先核對原始本文與 Messaging Channel secret；若 LINE 身分無法對應，核對 Provider、Channel 與 Account 註冊。擴充時依下方契約查現有入口及測試，規格型別可先準備，只有交付實際用例時才增加 Runtime Adapter。

目標分層與採納條件見 [變更與驗收](../../../../docs/development/architecture.md#變更與驗收)。

## 預先建立的官方協定型別

純型別沿用官方規格及鎖定 SDK 的 alias 或 Pick，不另建模型或 HTTP Client。[型別覆蓋驗證](../../../../tests/contract/line-protocol-types.ts)可先於產品接線。

一般能力的型別放在對應目錄的 `protocol.ts`。以 [Messaging](messaging/) 為例，訊息外觀與動作位於 `messages/`、`actions/`，事件與 Webhook 管理分別在 `events/`、`webhook/`。傳送、內容、Bot、使用者、群組、聊天室、受眾、洞察與優惠券各有自己的能力目錄。Partner 型別僅供預留，啟用仍須授權與接線。

以下入口依部署與執行環境分開。

- [Flex](messaging/messages/flex/) 分開定義 Message、Bubble、Carousel 與共用元件。
- [Rich Menu 型別](messaging/rich-menu-protocol.ts) 放在正式發布輸入目錄之外。
- [MINI App](mini-app/) 的 `admin-protocol.ts` 供伺服器使用。瀏覽器依環境、Session、送訊、個人檔案、好友關係、導覽、捷徑與 IAP 分開定義。

型別覆蓋驗證由 `pnpm typecheck` 編譯，逐一核對鎖定 Bot SDK 的十個 API Client 公開操作（同一 operation 的 WithHttpInfo 變體不另建入口）、Message、Action、Flex Container／Component、Template、Imagemap Action、Webhook Event 的完整 union。SDK 規格升級造成的新增或移除會使對應覆蓋檢查失敗，須查證後更新。LIFF browser 依本庫已採用及預留的公開能力分類，型別不保證方法在實際環境可用；尚無 SDK 型別的 Login OAuth/OIDC、MINI App Server HTTP（包括 IAP）、Quick-fill 等依下方官方規格及既有 Adapter 查閱，不宣稱已完整實作。SDK 中存在的內部或停用功能不視為公開能力。

protocol.ts 只編譯，不載入 → 有用例及平台資格？；有用例及平台資格？ （否）→ 維持預留；有用例及平台資格？ （是）→ Runtime Adapter 與 Context 接線；Runtime Adapter 與 Context 接線 → 驗證輸入、授權、期限、重送與 token 輪替；驗證輸入、授權、期限、重送與 token 輪替 → 平台驗收後更新能力矩陣。

## 能力、限制與實作矩陣

「SDK」指鎖定版本的官方套件（Bot SDK 11.4.0、LIFF 2.32.0）；HTTP 表示可採官方協定。測試欄是可查閱的本庫案例範圍，不表示本輪已執行或真機通過。「待」表示該能力在目前來源未見專用實作、正式呼叫或對應案例；同列只對點名的子集主張覆蓋。每次擴充應更新該列及下方接線證據。[SDK 原始碼](https://github.com/line/line-bot-sdk-nodejs) · [官方 OpenAPI](https://github.com/line/line-openapi) · [鎖檔](../../../../pnpm-lock.yaml)

| 官方能力與操作歸屬                                                                                                                                 | SDK／協定                                                     | 本庫封裝                                     | 正式接線                                | 測試證據／待辦                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------- |
| 共用憑證：Channel token v2.1、stateless、短期 token 的發行、查驗、撤銷依類型適用；長期 token 由 Console 核發                                       | Channel Access Token client／HTTP                             | SDK 契約測試                                 | 未接線                                  | line-api-contract 涵蓋發行、查驗、key discovery、撤銷；正式輪替待驗                 |
| Login：授權碼、state、PKCE、交換、更新、查驗、撤銷、UserInfo、ID token、profile、friendship                                                        | OAuth/OIDC HTTP；LIFF 登入另屬 LIFF                           | ID token 查驗；Service Message 使用 UserInfo | Firebase token 交換                     | line-auth；獨立 Web Login 流程待建                                                  |
| Webhook 驗簽、事件分派、重送；端點 URL 設定、讀取、測試                                                                                            | webhook 型別、驗簽、Messaging client                          | 入站、事件選擇、Inbox                        | Webhook route、worker                   | webhook；模擬器測 endpoint 設定與讀取；正式管理待接                                 |
| 表示：11 種 Message、Quick Reply、Action、Flex、Template、Imagemap                                                                                 | messagingApi 型別                                             | 確認回覆、Flex bubble、選單 actions          | 註冊確認、選單                          | webhook、rich-menu-publish；其他依使用點驗證                                        |
| 傳輸：reply、push、multicast、narrowcast（含進度）、broadcast、五種驗證端點、配額與已送數                                                          | MessagingApiClient                                            | reply、outbox push                           | worker、群組通知                        | webhook、line-group-notifications；模擬器另測五種派送、額度、narrowcast 進度        |
| 訊息內容、預覽、影音轉碼狀態；已讀與 loading                                                                                                       | Blob client、Messaging client                                 | 群聊媒體與已讀各有具名 Adapter               | Conversation 媒體下載、已讀依事件 token | line-api-contract 涵蓋下載、預覽、轉碼、loading 與已讀；預覽與 loading 正式入口待接 |
| 使用者 profile、followers、link token、OA 會員方案／訂閱；bot 資訊；group／room 摘要（group）、人數、成員 ID、成員 profile、離開                   | Messaging client                                              | 群組事件正規化、bot 資訊呼叫                 | 群組識別、註冊核對 bot                  | 群組整合；模擬器測 followers、成員、link token；OA 訂閱待                           |
| Audience 上傳／追加、點擊與曝光再行銷、共享與管理；Insight 派送、粉絲、人口、互動、彙總單位、Rich Menu 統計                                        | Manage Audience、Insight、Messaging clients 依 operation 分工 | 待                                           | 待                                      | line-api-contract 涵蓋 audience CRUD／上傳與部分 Insight；其他統計待                |
| Coupon 建立、查詢、列舉、停用；傳送 Coupon Message                                                                                                 | Messaging client 與 CouponMessage                             | 待                                           | 待                                      | 待；管理操作與訊息表示分開                                                          |
| Rich Menu 定義、圖片、Alias、預設、個人／批次綁定、進度與驗證                                                                                      | Messaging／Blob clients                                       | 版型、產圖、管理、發布                       | CLI、CI、編輯器                         | publish、render、browser；模擬器另測個人與批次操作；個人綁定不得用作註冊投影        |
| LIFF 初始化、環境、context、登入、scope、profile、好友、視窗、訊息、分享、掃碼、永久連結、plugin、語言、捷徑；Server API 列舉、增修、刪除 LIFF app | Browser LIFF；Server LIFF client                              | init、session、分享／送訊                    | MINI App 啟動與登入                     | line-adapters 測分享、line-api-contract 測 LIFF 管理；其餘瀏覽器操作與管理待接      |
| MINI App Service Message：取得通知 token、依模板傳送並輪替 token                                                                                   | HTTP                                                          | client、通知 session                         | 本地契約／模擬器                        | line-api-contract；正式入口待接                                                     |
| MINI App Quick-fill、IAP、加好友提示、分享、永久連結、捷徑                                                                                         | LIFF／官方 plugin；IAP server HTTP                            | 目前僅共用 LIFF 及 MINI App URL              | 啟動導流                                | 商品、支付回呼、Quick-fill 等待實作                                                 |
| MINI App 內建 action button、custom path、同意簡化、審核／發布、與 OA／Business Manager 連結、廣告及付款整合                                       | 平台 UI、Console、個別產品／供應商                            | 依申請開通                                   | 專案實際資格需查 Console                | 設定驗收與真機紀錄；無公開操作的項目不建 client                                     |

### 平台專屬能力與接線範圍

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

Create · 依 SDK 子型別純建構，保留 discriminator → Compose · 組合業務內容與容器允許的子型別；Compose · 組合業務內容與容器允許的子型別 → Validate · 型別、結構、語境與派送端點；Validate · 型別、結構、語境與派送端點 （失敗）→ 保留原始錯誤與安全診斷；Validate · 型別、結構、語境與派送端點 （通過）→ Deliver · 注入 client、資格與工作，指定收件者及憑證；Deliver · 注入 client、資格與工作，指定收件者及憑證 → 分記收件、業務結果、平台接受與未確認。

擴充先確認 owner、官方操作、執行環境與案例。Action 更新載體表並測必填、越界及合法組合；事件測 source/mode、缺欄與重送；傳輸測拒絕與部分失敗。更新矩陣與正式入口證據。

`index.ts` 限純表示，憑證、Node client、通知與工作儲存限 `.server.ts`。LIFF 延遲載入，Login 依賴 authentication，Messaging 使用 client/config 或純物件。Integration 不反向匯入消費者。優先沿用 SDK 型別、HTTP、OAuth、retry；不建全域 registry、基底類別或通用 Message DSL。

## 目錄責任與執行環境

| 位置                                                                                             | 執行環境及實際責任                                                                                                                        |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [`index.ts`](index.ts)                                                                           | 瀏覽器與伺服器共用入口，匯出 URL、分享、送訊、工作階段映射及聊天 TXT 解析等共用 adapter；SDK 初始化與 server client 直接匯入。            |
| [`config/`](config/)                                                                             | 伺服器讀取環境變數。LINE HTTP 客戶端預設使用官方端點，測試可啟用受限的 loopback 模擬站。                                                  |
| [`authentication/`](authentication/)                                                             | 伺服器提供共用 ID Token 驗證，經共用 HTTP 入口呼叫 LINE Login API。                                                                       |
| [LINE Login](login/)                                                                             | Login 擁有 Channel 設定及 UserInfo。                                                                                                      |
| [`mini-app/`](mini-app/)                                                                         | LIFF 初始化、工作階段、分享、送訊、官方入口 URL，以及 Service Message HTTP 協定和通知 Session；browser/server 依具名入口隔離。            |
| [Messaging runtime](messaging/runtime-client.server.ts) · [管理 SDK](messaging/client.server.ts) | 正式執行中的 Messaging 操作採有界原生 HTTP；Rich Menu 管理及發布沿用原生 SDK。兩者使用 Messaging Channel 憑證及既有受限模擬 origin。      |
| [`messaging/webhook/`](messaging/webhook/)                                                       | Node HTTP 入站。驗簽、解析 envelope，並將群組或多人聊天指向 Bot 的文字正規化後交給事件選擇與回呼。                                        |
| [`messaging/events/`](messaging/events/) · [`group/`](messaging/group/README.md)                 | 依聊天室選擇事件及持久化工作，也轉換群組互動、群聊收回與內容事件。群聊媒體與摘要傳輸見群組 Adapter 文件。                                 |
| [`messaging/chat/`](messaging/chat/) · [`inbox/`](messaging/inbox/)                              | Node worker 領取命令並執行已注入的處理器；聊天 TXT 解析為獨立 browser adapter。收件匣以 Firestore 保存命令與 reply 狀態、租約及重送資料。 |
| [`messaging/delivery/`](messaging/delivery/)                                                     | 傳送 reply token 對應的即時回覆，或從 Firestore outbox 執行可重送的推播；發送資格由呼叫端注入。                                           |
| [`messaging/messages/`](messaging/messages/)                                                     | 以 LINE SDK 型別建立確認及 Flex 訊息表示。事件選擇會使用確認訊息，業務文案由登記的呼叫端提供。                                            |
| [`messaging/rich-menu/`](messaging/rich-menu/)                                                   | 共用版型與 LINE Actions、Node 圖片渲染及管理發布。編輯與預覽由 [App Feature](../../../app/features/rich-menu/index.ts) 提供。             |

版本以 [pnpm 鎖檔](../../../../pnpm-lock.yaml) 為準。`@line/liff` 是 Browser LIFF SDK。`@line/bot-sdk` 提供伺服器的 Messaging API、Webhook 驗簽、LIFF Server 與 Channel Token 客戶端；訊息及事件模組也使用它的型別。`@line/liff-mock` 由 [本機 Mock](../../../../mocks/line/mini-app/init-mock.ts) 載入。MINI App Service Message 走 [官方 HTTP 契約](https://developers.line.biz/en/reference/line-mini-app/)，Rich Menu 伺服器渲染使用 Satori 與 resvg。[LINE Bot SDK](https://github.com/line/line-bot-sdk-nodejs) · [LIFF SDK 參考](https://developers.line.biz/en/reference/liff/)

## 真實依賴與信任邊界

- LIFF 身分憑證 → 伺服器驗證；Webhook 原始本文 （Messaging Channel 驗簽）→ 解析聊天室、操作者與收件 Bot；伺服器驗證 & 解析聊天室、操作者與收件 Bot → Account 對應 UID 與群組綁定。
- Account 對應 UID 與群組綁定 → 來源用例依 IAM 驗權；來源用例依 IAM 驗權 → Repository 作業授權、Activity、IssueClosed、派送資格；來源用例依 IAM 驗權 → Resource Human 參與規則。
- 來源用例依 IAM 驗權 → Content 群聊收集與人工確認。

`destination` 是收件 Bot user ID。Channel 密鑰、Admin SDK 與通知 token 限伺服器。TanStack Server Routes 由 Bootstrap 注入交易、事件處理器與派送資格，命令用共用租約心跳。命令、回覆與派送失敗只記操作、工作識別、適用的嘗試次數與 HTTP 狀態或固定分類，排除例外名稱與本文。

平台轉換依來源公開契約，業務操作由 Bootstrap 接線。Rich Menu 的 shadcn 介面由 App 組裝，LIFF Mock 限開發建置。[App 組裝](../../../bootstrap/README.md) · `../../../contexts/AGENTS.md` · [Infrastructure](../../README.md) · [瀏覽器輸出驗收](../../../../docs/development/stack/vite.md#建置與驗收)

## MINI App、LIFF 與 LINE Login

- MiniAppAccess → Firebase Auth：等待 Auth 恢復並嘗試續用工作階段
- 適用時：需要 LINE 登入
  - MiniAppAccess → LIFF：動態載入並初始化
  - LIFF → MiniAppAccess：sessionFromLiff 取得 ID Token
  - MiniAppAccess → 應用伺服器：POST /api/firebase-token
  - 應用伺服器 → 應用伺服器：驗證請求、Token 與已註冊的有效身分
  - 應用伺服器 → MiniAppAccess：通過後簽發 Firebase Custom Token
  - MiniAppAccess → Firebase Auth：以 Custom Token 登入
  - Firebase Auth → MiniAppAccess：Firebase ID Token
  - MiniAppAccess → 應用伺服器：POST /api/firebase-session
  - 應用伺服器 → MiniAppAccess：建立伺服器工作階段
- 註（MiniAppAccess,應用伺服器）：介面以 Firebase UID 為準，資源操作另行驗權

1. `miniAppUrl` 依公開配置組出 MINI App 或 LIFF 網址。LINE 導向應用端點後，由 [Mini App 路由](../../../app/layouts/mini-app/mini-app-route.tsx) 保留應用目的地並掛載 [MiniAppAccess](../../../app/features/iam/authorization/mini-app-access.tsx)。LINE 的 LIFF URL 導向及 `liff.state` 處理由 SDK 及平台契約定義。
2. [瀏覽器工作階段](../../../app/features/iam/identity/mini-app-session.ts)與 [miniAppSdk](mini-app/initialize.ts) 共用初始化 Promise，失敗可重試。正式環境使用 LIFF ID 與 `withLoginOnExternalBrowser`，本機走 Mock。
3. [sessionFromLiff](mini-app/session.ts) → [Token 路由](../../../routes/api/firebase-token/route.ts) → [交換入口](../../../bootstrap/operations/line-identity/line-firebase-token.server.ts)。先檢查同源、方法與輸入，再用 Channel ID 呼叫 `POST /oauth2/v2.1/verify`，核對 issuer、audience、期限、subject 與傳入的 nonce。
4. [Account 身分接線](../../../bootstrap/operations/account/line-identity.server.ts) · [Session 路由](../../../routes/api/firebase-session/route.ts)。登出時清除 Firebase session 與瀏覽器 Auth 狀態。

### 分享與聊天室送訊

[分享](mini-app/sharing.ts)與[聊天室送訊](mini-app/messaging.ts)各自處理 SDK 的執行條件。前者應在使用者手勢期間觸發，關閉未確認時回報 `unconfirmed`。後者檢查 LIFF 內的登入、可用聊天室與 `chat_message.write`。這些是 LIFF 使用者操作，與伺服器以 Official Account 發送訊息的 API 分開。[公開網址分享](../../../app/features/account/public-address/) 僅在使用者點擊且 LIFF 已初始化、已登入並支援選擇器時呼叫分享 API。否則以 [LINE 文字分享網址](https://developers.line.biz/en/docs/messaging-api/using-line-url-scheme/) 開啟分享介面。未確認結果不自動補送。瀏覽器驗證連結，選擇器回應由本機契約測試覆蓋，真機交付待驗。[LIFF URL 開啟流程](https://developers.line.biz/en/docs/liff/opening-liff-app/) · [LINE Login ID Token 驗證](https://developers.line.biz/en/reference/line-login/#verify-id-token)

### Service Message

初始 → check : UserInfo 核對 subject 後取得 session；check → ready : 有效且有餘額，保存新 token；check → finished : 到期或額度耗盡，清除 token；ready → sending : 同一 subject 仍有效且有餘額，依版本認領；sending → check : 成功，更新期限與額度；sending → ready : 明確拒絕；sending → uncertain : 結果未知，清除 token，不自動補送。

尚無正式路由或排程。MINI App Channel Access Token 搭配 LIFF Access Token 向 `/message/v3/notifier/token` 交換，`/message/v3/notifier/send?target=service` 發送模板，狀態存於 `lineNotificationSessions`。 [HTTP Client](mini-app/service-message/client.server.ts) · [Session 接線](mini-app/service-message/notification-sessions.server.ts) · [本機契約測試](../../../../tests/contract/line-api-contract.test.ts) · [LINE Service Messages](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/)

## Messaging API、Webhook 與聊天室

- POST /api/line/webhook → 原始位元組驗簽有效？；原始位元組驗簽有效？ （否）→ 拒絕，不解析 payload；原始位元組驗簽有效？ （是）→ 解析後依聊天室與登記項目篩選。
- 解析後依聊天室與登記項目篩選 → 先保存需排隊的工作；先保存需排隊的工作 （持久化失敗）→ 不可確認收件成功；先保存需排隊的工作 （完成）→ 執行適用的已讀、即時回覆或群組處理。
- 執行適用的已讀、即時回覆或群組處理 （收件處理成功）→ HTTP 200 僅確認收件；執行適用的已讀、即時回覆或群組處理 → 依回覆或工作狀態追蹤派送。

[POST 路由](../../../routes/api/line/webhook/route.ts) · [handleLineWebhook](../../../bootstrap/operations/line-messaging/line-webhook.server.ts) · [LINE Webhook 驗簽](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/)

| 來源               | 正式接線                                                                                                                                                                                                                                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user` 個人聊天室  | [帳戶註冊](../../../bootstrap/operations/line-identity/line-account-registration.server.ts)處理「註冊」、顯示名稱與公開 ID。處理器確認來源 LINE user ID，且收件 Bot 與 API Client 相符，再交由 Account 建立或重讀已存在的 LINE 身分與帳戶。此案例用即時 reply；跨 Channel 對應 LINE user ID 時依 `AGENTS.md`確認 Provider。 |
| `group` 群組聊天室 | [群組事件](../../../adapters/in/line/group-events.ts)處理提及 Bot 後的「查詢群組 ID」、已登記的群組指令及 Bot 離開事件。查詢由 App 解析現有 Account principal，Account 管理群組綁定與在席狀態。`/api/line/group-notifications` 的綁定或解除另經用例和 IAM 檢查。                                                            |
| `room` 多人聊天室  | Webhook 解析與事件選擇可辨識此來源及指向 Bot 的文字。正式接線的群組識別、離開及綁定使用 `group`。                                                                                                                                                                                                                           |

### 命令與回覆工作

一般命令／回覆工作由 [收件匣](messaging/inbox/inbox.server.ts) 寫到 `lineJobs`，以 destination 與 `webhookEventId` 去重。Node [worker 入口](../../../bootstrap/operations/line-messaging/line-worker-entry.server.ts) 分開執行 command、reply 與 outbox。命令工作依來源、事件與操作找回登記處理器，回覆工作沿原 reply token 執行；目前正式 Webhook 僅登記上述個人即時項目與明確的群組處理器。[LINE 收件事件](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) · [LINE 群組與多人聊天室](https://developers.line.biz/en/docs/messaging-api/group-chats/)

[推送工作](../../../adapters/out/messaging/line-delivery.server.ts)協調領取、來源重驗、請求指紋與回執。[Outbox](messaging/delivery/outbox.server.ts)在儲存交易中核對租約，提交後由工作端再次核對派送期限。[協定傳送](messaging/delivery/push.server.ts)只使用已固定的要求與鍵。即時推送不得領取背景工作或改寫不相符的回執。回覆使用原 Token，過期後釋放，已有嘗試且無受理證明時記為未確認。

### IssueClosed 群組通知

- Repository → Repository：IssueClosed 後檢查來源與綁定
- Repository → lineDeliveries：交易內保存群組 Push 與固定 retry key
- 註（lineDeliveries,派送入口）：提交後由操作、worker 或排程觸發
- 派送入口 → Repository：重查當前綁定與 Repository 狀態
- 若：仍有資格
  - 派送入口 → LINE：沿用原請求與固定 retry key
  - 派送入口 → lineDeliveries：記錄接受、拒絕、待重試、過期或未確認
- 否則：不再有資格
  - 派送入口 → 派送入口：不送出
- 註（派送入口,LINE）：平台接受未證明實際送達

[App 事件接線](../../../bootstrap/events/repository-event-bus.server.ts) · [群組通知組裝](../../../bootstrap/operations/line-messaging/line-group-notifications.server.ts) · [派送入口](../../../bootstrap/operations/line-messaging/line-delivery.server.ts) · [排程入口](../../../routes/api/internal/retry-repository-events/route.ts) · [LINE API retry key](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/)

## Rich Menu

LINE 原生 Rich Menu 顯示於 Official Account 的一對一聊天。MINI App 內的 [`/rich-menu` 編輯頁](../../../app/pages/rich-menu/rich-menu-route.tsx) 使用共用版型與畫稿預覽，並透過 [伺服器渲染](../../../bootstrap/operations/rich-menu/rich-menu-render.server.ts) 匯出 PNG。`rich-menu.json` 是編輯器與六格輸出的設定；[原生定義](messaging/rich-menu/grid.ts) 預設展開日常頁，提供三頁切換 Alias，並以 MINI App URL 作功能入口。

正式發布見[選單時序](messaging/rich-menu/README.md)。CLI 手動建立與啟用用 `manage-menu.server.ts`，單張 `publish-grid.server.ts` 用於契約測試。 [操作 CLI](../../../../scripts/line/rich-menu.ts) · [`publishNative`](messaging/rich-menu/publish-native.server.ts) · [Rich Menu 規則](messaging/rich-menu/AGENTS.md) · [發布工作流程](../../../../.github/workflows/rich-menu.yml) · [LINE Rich Menu](https://developers.line.biz/en/docs/messaging-api/rich-menus-overview/)

## 驗收入口

- 先跑 `pnpm check:architecture` 與 `pnpm typecheck`。瀏覽器／伺服器匯入有變更時，依 [Bundle 驗收](../../../../docs/development/stack/vite.md#建置與驗收)檢查新產物。
- LINE Login、Messaging 和 Service Message 的協定用 [LINE Auth 測試](../../../../tests/contract/line-auth.test.ts)、[LINE API 契約](../../../../tests/contract/line-api-contract.test.ts)及 [Webhook 驗收](../../../../tests/integration/webhook.test.ts)。需要 Firestore 的測試由 [Firebase Emulator](../../../../docs/development/integrations/firebase.md#本機與驗收) 啟動，群組流程另跑 [群組通知整合測試](../../../../tests/integration/line-group-notifications.test.ts)。
- Rich Menu 執行 `pnpm verify:rich-menu`。LINE Console、Provider、真機導流及正式 Channel 發布，依 [LINE 本機與真機指南](../../../../docs/development/integrations/line/README.md) 在對應環境驗收。

### 本機聊天記錄與群組媒體

瀏覽器的 [LINE 聊天記錄解析器](messaging/chat/chat-export.browser.ts) 只解析使用者選取的本機 TXT，不依賴服務端 SDK 或憑證。

Conversation 經已驗簽群組事件取得平台訊息 ID。政策核准後，服務端使用原生 Messaging API Data GET 經共用單次 HTTP 與有界本文讀取下載限量內容；外部媒體 URL 排除。來源解析、重送及真機驗收依[媒體操作指南](../../../../docs/development/integrations/line/conversation.md#讓群組附件進入人工把關)。

### 上游請求與重試

LINE Login 的 ID Token 驗證、UserInfo 與 MINI App notifier 非 SDK HTTP 接線共用 [upstream](../../http/request/upstream.server.ts) 的一次請求、禁止轉址及原有 5 秒期限。保留各協定的拒絕、失敗與未確認結果；ID Token 的 400/401 仍是明確憑證拒絕，而其他非成功狀態仍為 provider failure。Bot SDK、Webhook 原始位元組驗簽、Retry Key、Reply Token 及 Service Message token rotation 仍使用各自原生契約；不得將 LINE 接受請求視為接收者已收到訊息。

[Retry Protocol](messaging/delivery/retry-protocol.server.ts) 依有序輸入產生穩定識別，讓[審核事件](messaging/messages/review-trial.server.ts)與群組摘要可在寫入 Outbox 前決定重送鍵。此模組也統一 inline 與 durable push 的 24 小時 provider window、60 秒安全裕度與非空 accepted-request ID。HTTP 409 本身不構成接受證明，Reply Token 與 notifier token rotation 保留各自語意。

### SDK 傳輸限制與管理工作流

Bot SDK 11.4.0 不提供 AbortSignal、期限或自訂 Fetch。執行期以固定端點和 upstream 取消實際請求。

- 操作 （Push、Multicast、Narrowcast、Broadcast）→ 15 秒，重送沿用原 UUID；操作 （Reply）→ 5 秒，一次性 token，無 retry key；操作 （已讀、Bot Info）→ 5 秒，Bot Info 有界解析並核對 subject。
- 操作 （媒體 GET）→ 20 秒；5 秒，一次性 token，無 retry key （可能已送出後遇 400 或過期）→ 未確認；5 秒，一次性 token，無 retry key （從未領取即逾期）→ 明確過期。

派送以 2xx 或有接受證據的重試 409 判定，不解析無用的成功本文。 [Messaging client](messaging/runtime-client.server.ts) · [媒體 GET](messaging/group/conversation-content.server.ts) · [原生契約](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/) · [Provider 驗收](../../../../tests/contract/provider-boundaries.test.ts) · [Webhook 驗收](../../../../tests/integration/webhook.test.ts)

Rich Menu 管理 SDK 保留原生傳輸限制，隔離於執行期派送之外。Channel Token 與 LIFF 管理僅由契約測試直接使用 SDK。管理發布另行授權與驗收。 [發布輸入](../../../../scripts/line/rich-menu-release-inputs.mjs)

### LIFF 初始化與本機驗收

同文件的 LIFF 入口固定，移除提示不改變身分。不同入口須新文件。Maps／LIFF 初始化及等待邊界見 [Browser 驗收](../../../../tests/browser/provider-boundaries.spec.ts)
