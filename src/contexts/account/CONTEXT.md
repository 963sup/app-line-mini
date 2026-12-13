# Account

Account 是 LINE 身分到平台 UID、組織 Membership、直接 Owner 與 Team 的來源。IAM 消費這些事實評估資格。涉及資源的操作另走其來源，參見[統一治理模型](../domain-map.md#統一治理模型)。

支援子域「帳戶與組織治理」。以帳戶、個人檔案與組織名冊回答「這是誰、屬於哪個帳戶」。Account 保存身分對應及組織事實。IAM 評估資格，Repository／Project 各自保存資源歸屬。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

使用者以平台 Session 讀取帳號摘要；Account 先取得 IAM 決策，再讀既有使用者紀錄。

參見[通用語言](language.md)與[帳號讀取契約](application/queries/directory/read-account.ts)。

[Owner 領域規則](domain/ownership/ownership.ts) 定義同帳戶的成員資格與直接指派如何共同維持最後一位 Owner。

Enterprise 與 Organization 更新時保留穩定帳戶 ID。刪除由有效 Owner 以當前版本執行，仍有專案、儲存庫或旗下組織時回報衝突。團隊更名維持原歸屬，仍有子團隊或組織連結時拒絕刪除。[操作與驗收](../../../tests/integration/resource-lifecycle.test.ts)

[公開 Profile](application/queries/profile/read-public-profile.ts) 向已登入的使用者提供可定位的 User ID、顯示名稱，以及本人填寫的 Bio、公司、地點與公開頭像網址。Follow 在 Account 中形成有方向的關係，寫入僅限 Session 本人；私人帳戶與來源資源沿用各自授權。

[本人 Profile HTTP 入口](../../routes/api/handlers/account/profile/user-profile.http.server.ts) 驗證更名與刪除輸入並解析 Session。Account 依已驗證的 UID 更新或移除個人檔案，刪除需明確確認。[更名與重新載入驗收](../../../tests/browser/profile.spec.ts)

企業治理目錄依管理者對企業的當前資格列出實際所屬組織，並區分能否進入及管理個別組織。個人切換器仍以本人 memberships 為來源。企業 Team 的組織指派和解除重用雙方治理資格及版本檢查。團隊網址以組織 ID 和組織內的團隊 UUID 定位可見 Members、Repositories、Child teams、Settings。[治理查詢](../../bootstrap/dependencies/account/firestore/governance.server.ts) · [帳戶頁](../../app/pages/account/owner-account-page.tsx) · [Team 瀏覽器驗收](../../../tests/browser/team-switcher.spec.ts)

組織 Owner 可將團隊移至同組織的另一個父團隊或解除父團隊。命令檢查祖先鏈，拒絕自我、後代及不存在的父團隊，並以組織版本保護並行變更。Child teams 由同一份 parentTeamId 推導。組織 People 的 Organization permissions 與 Enterprise permissions 入口沿用各名冊的授權。[團隊命令](application/commands/team/manage-teams.ts) · [規則案例](tests/application/team/manage-teams.test.ts) · [瀏覽器操作](../../../tests/browser/team-switcher.spec.ts)

### 所有權、團隊與追蹤

團隊父子關係限同組織、無環，解除父團隊後保留團隊自身與成員；追蹤雙方須為不同使用者。[領域實作](domain/team/parent-team.ts) · [相關構件](domain/follow/follow.ts) · [交易與驗收](ports.md)

所有權管理入口的 `inspect` 讀取帳戶版本、成員與直接 Owner，沿用有效 Owner 檢查。讀取與異動共用 HTTP 路徑，異動命令只承接寫入。[請求分派](../../bootstrap/operations/account/ownership/manage-owners.server.ts) · [入口驗收](../../../tests/integration/resource-lifecycle.spec.ts)

個人頁面的追蹤設定使用 POST RPC；驗證 Session 主體後由 Account 的用例判斷自我追蹤與目標可見性。 [Operation 入口與行為驗收](../../../docs/development/operations.md#傳輸入口與意圖的雙向對照)

Account 保存組織成員、直接 Owner、團隊成員及團隊世代。IAM 在 Repository 授權交易中讀取同一份 Account 快照。撤銷成員會終止其組織基礎及團隊來源，仍有效的單庫直接授權可獨立成立。

Profile 狀態由本人設定或清除，可含表情、80 字元訊息及 Busy 標記。狀態到期後停止呈現。可見範圍預設為已登入的個人檔案查閱者。若限定組織，除了本人之外，只有與設定者仍同屬該組織的查閱者可查看。Busy 標記呈現在個人檔案。[狀態入口](../../routes/api/handlers/account/profile/user-profile.http.server.ts) · [瀏覽器驗收](../../../tests/browser/profile.spec.ts)

Sponsors 管理本人與有效 Owner 所屬 Organization 的外部贊助連結。可刊登、下架及收藏連結，下架後從目錄及可見收藏移除。付款由外部網站處理。[入口](../../routes/functions/account/sponsors/sponsors.functions.ts) · [權限與生命週期驗收](../../../tests/integration/account-gists-sponsors.test.ts)

LINE 入口的 Token 依各 Channel 驗證。相同 Provider 的已驗證使用者沿用原 Login 綁定的 Firebase UID；身分綁定衝突時停止登入與註冊，交由核實。[入口與帳戶驗收](../../../tests/firebase/line-identity.spec.ts)

Gist 是 User 的文字片段，刪除帳戶時一併清理。可由擁有者查閱及編輯，其他查閱者只看到公開項目。每帳戶最多 30 筆；編輯與刪除須符合目前版本，容量與版本在同一筆交易核對。[正式入口](../../routes/functions/account/gists/gists.functions.ts) · [交易驗收](../../../tests/integration/account-gists-sponsors.test.ts)

個人檔案可分享 LINE 推薦連結。新使用者確認建帳時，交易僅在推薦人個人帳戶仍存在時記錄 referredBy；既有帳戶沿用首次歸屬。

Account 的帳戶種類為 User、Enterprise、Organization，分別由 `user`、`enterprise`、`organization` Domain Model 表達；Enterprise 與 Organization 共享 `ownership`、`team` 規則，但各有獨立治理根及版本。Account 不是通用寫入聚合。Organization 可獨立或隸屬一個 Enterprise；Team 的所有者是 Enterprise 或 Organization。父子團隊同組織且無環，加入組織保留企業團隊原歸屬。User 與 Organization 各自擁有 Repository 或 Project。移除前檢查依賴並交接，並行治理始終保留有效 Owner。

移除 Profile 時同交易登記以 UID 識別的 Auth 清理，拒絕舊憑證，由排程接續失敗工作。Account 按首次完成 Issue 的事件操作者授予成就，保留首次日期。公開與私人摘要的讀者資格由 [IAM 政策](../iam/CONTEXT.md)判定。[私人摘要測試](tests/application/directory/read-account.test.ts)

[Follow（追蹤）領域契約](domain/follow/README.md)

新增登入渠道前須核定外部識別與現有 UID 的對應及衝突處理。新增帳戶類型前須定義歸屬、有效 Owner 與移除依賴；既有名冊及資格用例仍依[模型](model.md)驗證。

**模組決策。** User、Enterprise、Organization 分別建模。每個治理帳戶以自己的名冊版本管理 Owner 與 Team；只有 Organization 持有企業歸附、Team Link 及庫基礎權限事實。個人資料、身分綁定和個人資源各自有寫入範圍；在 Account 內補列「贊助頁」的刊登與收藏政策，沿用既有公開操作。[模組裁定](model.md#模組裁定)

**能力與事實邊界。** 登入身分、帳戶與名冊提供可追溯的治理事實。Owner 指派、企業歸附、團隊階層依帳戶版本寫入。IAM 可提供資格政策，簽到、合約、專案的狀態由各自的來源用例裁定。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)

Interaction 擁有群組設定。 [群組綁定契約](../../../docs/design/line-group-interaction.md)

企業歸附變更保存獨立 `enterpriseAffiliationVersion`（沿用該次帳戶版本），供 Points 委派在退出及重新歸附後判定失效。既有缺少世代的當前歸附以 0 解讀，不回填；一般名冊或 Team 異動不推進歸附世代。

## 身分映射的生效條件

主綁定以經渠道驗證的 LINE Subject 解析唯一平台 UID；替代入口僅佐證同一主綁定。主綁定缺失而替代綁定已存在，或兩端指向不同 UID，均拒絕交換及註冊；不得以名稱或組織關係推定同一人。未登記者依現行註冊用例原子建立主綁定與使用者。新增渠道須驗證重登、跨入口一致、衝突無副作用及撤權後不能取得原資格。

本人可透過 `account.profile.setInterfaceLocale` 保存私有介面語言偏好（`zh-TW`／`en`）。Session 驗證本人後回傳此欄位；公開 Profile 不揭露。缺少偏好時保留裝置／LINE 語言解析，不推測或回填。更新與刪除均使用同一 users 文件，拒絕過期主體或不存在帳戶。
