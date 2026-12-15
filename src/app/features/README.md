# Feature 開發導覽

[現行架構 · 職責與驗收矩陣](../../../docs/development/architecture.md#職責與驗收矩陣)

Feature 是來源能力在 App 的呈現入口，擁有其表單、查詢、異動、草稿、訂閱和快取語意。跨域組合及頁面安排分別由 Widget、Workflow、Page 負責。

| 位置                                     | 責任                                                   |
| ---------------------------------------- | ------------------------------------------------------ |
| `<context>/<capability>/`                | 來源資源或操作的 UI、Hook、Query、Mutation、View Model |
| `<context>/index.ts` 或具名子入口        | 供其他呈現構件使用的公開 API                           |
| `<context>/query-keys.ts`（既有者）      | 來源查詢鍵                                             |
| [rich-menu](rich-menu/)、[tools](tools/) | 具名平台呈現能力，不建立跨域業務分派                   |

已存在的 Feature 目錄不等同 Bounded Context；實際來源所有權依 [Domain Map](../../contexts/domain-map.md)。新功能先定位業務來源、選擇既有能力，再依 [操作契約](../../core/operation/README.md) 接入正式 RPC 或既有協定。資料流由來源契約與 Feature 到公開呈現入口；Workflow 可協調來源快取，但不擁有來源資料。

例如：Issue 互動歸 [repository/issue](repository/issue/)，專案收錄歸 [project/project-item](project/project-item/)，固定檔案版次歸 [content/file](content/file/)。跨域畫面組合移至 [widgets](../widgets/README.md)，多步驟工作移至 [workflows](../workflows/README.md)。

## 簽退旅程的 UI 分工

- [Repository](repository/) 的簽到、簽退與目前場次共用一次資格讀取。Activity 以同一份場次資料顯示清單或指定明細。
- [Finance](finance/) 將預算摘要、費率設定與異動歷程分開。審核操作從同一份查詢選取案件、呈現證據與提交決策。本人進度、歷史及審批各自按需載入。
- [Points](points/) 以已確認的帳本結果顯示餘額與交易，展開指定交易才查詢關聯簽退。[Repository 收件匣](repository/inbox/) 依日期或儲存庫分組，單筆通知自行處理狀態異動。簽退進度由收件匣頁面另外組合。

[App 安置與依賴](../README.md) · 作用域規則見 `AGENTS.md` · [UI 驗收](../../../docs/development/ui-architecture-verification.md)
