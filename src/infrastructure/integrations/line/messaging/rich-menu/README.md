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
