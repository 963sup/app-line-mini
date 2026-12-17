# LINE Rich Menu

[現行架構 · LINE 整合與執行環境約束](../../../../../../docs/development/architecture.md#line-整合與執行環境約束)

- publishNative → LINE 選單管理：驗證定義並讀取別名
- 逐一：各版本選單
  - 若：別名指向相符版本
    - publishNative → publishNative：沿用選單 ID
  - 否則：需要新選單
    - publishNative → LINE 選單管理：建立選單
    - publishNative → LINE 圖像服務：上傳 PNG
- publishNative → LINE 選單管理：全部圖像就緒後新增或更新有差異的別名
- publishNative → LINE 選單管理：回讀全部別名
- 若：別名全部吻合
  - publishNative → LINE 選單管理：必要時切換預設，重讀預設與別名
  - 適用時：新版已確認且存在可清理舊版
    - publishNative → LINE 選單管理：僅刪除受管理且沒有別名引用的舊版
    - publishNative → LINE 選單管理：再查預設、別名及選單
- 否則：別名不符
  - publishNative → publishNative：終止發布，不切換預設

圖中的 `publishNative` 只處理選單協定。註冊資格、帳戶治理與業務命令由來源用例決定。

[定義](rich-menu.json) · [原生表示與熱區](grid.ts) · [畫稿](artwork.ts) · [產圖](render.server.ts) · [管理](manage-menu.server.ts) · [格線發布](publish-grid.server.ts) · [原生發布](publish-native.server.ts)

編輯互動位於 [Rich Menu Feature](../../../../../app/features/rich-menu/)，發布命令由 [LINE 腳本](../../../../../../scripts/line/) 與 [GitHub Workflow](../../../../../../.github/workflows/rich-menu.yml) 接入。發布順序與清理邊界見 [AGENTS.md](AGENTS.md)。

[LINE 平台導覽](../../README.md) · [發布測試](../../../../../../tests/rich-menu-publish.test.ts) · [渲染測試](../../../../../../tests/rich-menu-render/)

## 訪客選單分階段啟用

在隔離環境以 `pnpm line:rich-menu render-onboarding` 產生受版控的三頁與獨立 Guest 畫稿。正常 CI 沿用三頁流程。訪客別名存在時，三頁發布會在寫入前中止，須改用完整流程。啟用及回退皆要求四個別名與已準備版本相符，缺少版本不自動重建。以下維運動作需另行授權，限定同一個已驗收版本及核准的 Bot，與正常發布串行執行。

1. 使用 `prepare-onboarding <Bot ID>` 核對原始定義、PNG、Bot、上傳及回讀別名。此步會改變別名，但不切換預設或刪除選單。
2. 先驗證既有帳戶逐人連結及讀回，盤點不可觸達、衝突、手動選單及未確認結果。未完成遷移不得啟用。
3. 核准後才使用 `activate-onboarding <Bot ID>` 切為訪客預設，抽查新舊用戶。若需退回正式三頁，使用 `rollback-onboarding <Bot ID>` 恢復日常預設，逐人連結另行核對。
4. 訪客別名存在時暫停舊選單清理，因別名清單不能證明無個人連結。未證明引用已解除不可刪除舊版。別名缺失時個人同步停用。

[個人連結對帳](user-menu.server.ts) 使用有期限的 LINE 原生請求，重讀來源與平台狀態。未確認的寫入須以上次結果重新對帳。不得從操作選單推定任何業務權限。

## 帳戶同步

伺服器環境的 `LINE_ONBOARDING_BOT_ID` 預設不設定。設定後仍需核對 Bot、已簽章事件的目的地與訪客別名。私聊 Follow、成功註冊、已註冊者輸入「註冊」及推薦註冊取得有效憑證後對帳。選單說明不推進註冊草稿。解除追蹤沿用通知偏好處理，不刪除帳戶。

同步為可重入的介面更新。未確認時以相同目標重讀，連線失敗記錄診斷，下一次 Follow 或「註冊」可再次同步。尚無背景補送與正式遷移工具，禁止據此宣稱全部用戶已同步。帳戶停用或綁定衝突不視作未註冊，手動選單不覆寫。邀請由通知頁或原有邀請連結進入，核銷仍由來源明確確認。

### 對帳診斷

訪客別名與平台實際預設須相符，才解除既有管理連結。寫入逾時或 5xx 後先重讀，最多兩輪；4xx 不立即重送。服務日誌僅記錄結果、狀態碼或錯誤類別。inactive 先核對發行階段，conflict 核對身分，unmanaged 交由管理者確認，unconfirmed 需重新對帳。若 401/403 檢查 Bot 設定，429 等待限流解除。無法依一次 404 或投遞失敗推定帳戶不存在或用戶已封鎖。正式切換仍須逐人遷移證據及另行授權。
