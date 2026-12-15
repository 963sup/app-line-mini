# LINE Rich Menu

[現行架構 · LINE 整合與執行環境約束](../../../../../../docs/development/architecture.md#line-整合與執行環境約束)

圖文選單的技術定義、格線、圖像產出與發布接線。本目錄管理 LINE Rich Menu 協定，不持有註冊資格、帳戶治理或業務命令。

| 位置 | 責任 |
| --- | --- |
| [rich-menu.json](rich-menu.json)、[native-menu.ts](native-menu.ts) | 選單定義與原生表示 |
| [grid.ts](grid.ts)、[artwork.ts](artwork.ts) | 版型、熱區及圖像表示 |
| [render.server.ts](render.server.ts) | 伺服器產圖 |
| [manage-menu.server.ts](manage-menu.server.ts) | 平台選單管理 |
| [publish-grid.server.ts](publish-grid.server.ts)、[publish-native.server.ts](publish-native.server.ts) | 發布接線 |

編輯互動位於 [Rich Menu Feature](../../../../../app/features/rich-menu/)，發布命令由 [LINE 腳本](../../../../../../scripts/line/) 與 [GitHub Workflow](../../../../../../.github/workflows/rich-menu.yml) 接入。發布順序與清理邊界見 [AGENTS.md](AGENTS.md)。

[LINE 平台導覽](../../README.md) · [發布測試](../../../../../../tests/rich-menu-publish.test.ts) · [渲染測試](../../../../../../tests/rich-menu-render/)
