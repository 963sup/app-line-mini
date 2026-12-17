# TODO — 實作與驗收清單

v0.1 / 2026-12-18。對應 [PLAN.md](plan.md) 里程碑、[SPEC.md](spec.md) 驗收 ID、[PRD.md](prd.md) 需求。勾選項目代表已核對的工作，正式發布另需授權。

## M00：基準與決策
- [x] B01 確認 work 最新 commit、AGENTS.md、四個 Context 邊界及操作清冊。
- [x] B02 盤點實際 menu 配置、註冊、邀請、群組 binding、適用 tests。
- [ ] B03 確認第一批範圍與安全發布環境；核准 Guest 按鈕文案。
- [x] B04 維持外部協作者的現有簽到限制；確認工作偏好模型及移轉行為。
- [x] B05 記錄現有測試基準及缺口，不將未執行測試標為通過。

## M01：Rich Menu 基礎（FR-01）
- [x] RM01 新增 Guest 定義、圖像、hitbox、message/URI 驗證。
- [x] RM02 保留 Registered 三頁及 alias；確認現行 18 URI 不破壞。
- [x] RM03 調整 publisher 以獨立管理 Guest 配置，不盲目突破 native 三頁限制。
- [x] RM04 實作或復用 per-user link/unlink/get；驗證實際連結，不只 HTTP 成功。
- [x] RM05 設計版本化 menu projection、重試、錯序事件修復。
- [x] RM06 測試上傳/alias/Default 失敗、舊 menu 引用、回滾。
- [x] RM07 完成發布 runbook 及可觀測性；尚不改 production default。
- [x] RM08 驗收 AT-01~03 相關選單部分。

## M02：註冊與身分生命週期（FR-01、02）
- [x] ID01 Follow/重新追蹤以已驗證外部身分查 IAM。
- [x] ID02 查無帳戶 → Guest；已註冊 → Registered；故障/衝突 → 修復。
- [x] ID03 接上既有 register-line 命令，提交及必要 provisioning 後安排同步。
- [ ] ID04 調整註冊/邀請旅程，保留意圖並明確接受。
  - [x] 本機 Guest 由邀請入口完成註冊後，前往通知頁明確接受組織或儲存庫邀請。正式跨頁續接仍待驗收。
- [x] ID05 Unfollow 不刪除 User 及活動，不繼續不必要的投遞。
- [x] ID06 模擬 API 失敗、重播、錯序及重複註冊。
- [ ] ID07 先試點已註冊用戶，驗證連結、修復失敗、確認回滾。
- [ ] ID08 獲發布授權後切 Default，監控既有用戶，安全清理舊版。
- [ ] ID09 驗收 AT-01~04。
  - [x] Playwright 已覆蓋本機追蹤、註冊、重新追蹤和單庫邀請。AT-04 已覆蓋註冊前摘要連結、原視窗恢復及明確接受，真機與跨裝置待驗收。

## M03：資源關係與能力（FR-03）
- [x] AC01 追查 effectiveRepositoryPermission、role、team inheritance、summaryOnly。
- [x] AC02 找出現有可協作 Repository 查詢，缺口才新增具名清單。
- [x] AC03 納入合法 owner/direct/base/team 來源，包含外部協作者。
- [x] AC04 保留 listEligibleRepositoryActivities 專用資格；不可當通用協作清單。
- [x] AC05 以 Resource.Human participationAccess 檢查可簽到。
- [x] AC06 區分庫管理、組織管理、企業治理；不要推導無關權限。
- [x] AC07 加入 summary/外部 write/admin/撤權/團隊異動測試。
- [x] AC08 驗收 AT-05。

## M04：上下文（FR-04）
- [x] CT01 確認 IAM 個人偏好資料契約、來源 ID、世代和版次。
- [x] CT02 實作具名讀/設定/清除偏好，僅明確操作更新。
- [ ] CT03 實作簽到目標解析：明確目標、群組限制、私聊有效偏好、0/1/多候選。
- [x] CT04 簽退先讀原 ActiveCheckIn，區分 none/unavailable/conflict。
- [ ] CT05 工作切換 UI；顯示來源名稱、關係與適用能力。
- [x] CT06 處理封存、移轉、撤權、過期選擇與跨庫場次。
- [ ] CT07 驗收 AT-06~08、15。

## M05：情境式選單（FR-05）
- [ ] MP01 設計 Personal、Collaboration、Operations、Management 配置與共用入口。
- [ ] MP02 使用具名能力投影，不能作為來源授權。
- [ ] MP03 多重關係用戶可切換情境；不新增全域角色分類。
- [ ] MP04 舊版選單及權限改變時維持兼容、重新授權及同步。
- [ ] MP05 驗收 AT-03、05~08。

## M06：LINE 私聊操作（FR-06）
- [ ] LN01 接上既有簽到、簽退、位置/必要證據及 receipt。
- [ ] LN02 實作成功與失敗的最小回覆、私密通知選項。
- [ ] LN03 逐一接線休息、移動、我的工作；定義各自作用域。
- [ ] LN04 依現有具名契約接線申請、核准、建立、邀請。
- [ ] LN05 重試、併發、通知未確認與跨庫驗收。
- [ ] LN06 驗收 AT-06~08、12、15。

## M07：LINE 群組（FR-07）
- [ ] LG01 盤點 interaction.groupBinding.*、當前群組世代與能力。
- [ ] LG02 實作一次性綁定證明與安全連結；保留舊查群組 ID 流程。
- [ ] LG03 綁定確認時重驗 actor、群組、來源管理權限。
- [ ] LG04 群組來源解析、目標限定、多目標選擇、取消或過期。
- [ ] LG05 群組公告與通知最小化、敏感資料轉私聊。
- [ ] LG06 離群、重綁、撤權、證明轉傳及重播測試。
- [ ] LG07 驗收 AT-09、10、14。

## M08：Telegram 私聊（FR-08）
- [ ] TG01 保留已驗證 /ping，建立具名業務路由。
- [ ] TG02 擴充 IAM 外部身分及唯一性契約。
- [ ] TG03 既有帳戶綁定：雙端驗證、initData 校驗、期限、重播、衝突。
- [ ] TG04 /start、Command、Inline Keyboard、Callback 及 Mini App 入口。
- [ ] TG05 共用工作偏好、目標解析、簽到簽退與來源驗證。
- [ ] TG06 獨立事件去重與外部 delivery；不復用診斷 claim 當業務 receipt。
- [ ] TG07 驗收 AT-11~13、15。

## M09：Telegram 群組（FR-09）
- [ ] GG01 擴充群組綁定平台/bot/chat 命名空間，確認現有契約可演進。
- [ ] GG02 群組 command/callback/連結，解析 actor 及場景。
- [ ] GG03 共用群組作用域、來源交易及能力限制。
- [ ] GG04 群組公告、離群、撤權、重綁及跨通道去重。
- [ ] GG05 驗收 AT-09~14。

## 每階段 Definition of Done
- [ ] 已明確所有者及具名操作；無第二份身分/權限/活動權威。
- [ ] 已核對來源契約、資料保存、世代、授權與回放語意。
- [ ] 對應單元、契約、整合、E2E 與回歸測試有實際執行證據。
- [ ] 失敗路徑、併發、重試及回滾已驗收。
- [ ] 更新必要 CONTEXT、model、ports、操作清冊、集合清冊、整合文件。
- [ ] 不含未授權的外部發布或生產寫入。

## 既有測試參考
- tests/rich-menu-publish.test.ts
- tests/e2e/quick-menu.spec.ts
- tests/firebase/line-identity.spec.ts
- tests/integration/repository-named-access.test.ts
- tests/integration/activity.test.ts
- tests/integration/line-group-interaction.test.ts
- tests/e2e/line-group-notifications.spec.ts
- tests/contract/telegram.test.ts

執行前確認最新分支路徑及測試指令；本清單未執行測試。
