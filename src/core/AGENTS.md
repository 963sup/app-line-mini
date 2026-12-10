# Core

- **Responsibility**　Thin Core 提供穩定、框架獨立的共用語意、型別、協定與純函式。
- **Ownership**　具名業務規則與單一用例所需的 Port 歸來源 Context；技術 Adapter 歸 Infrastructure，依賴由 Bootstrap 組裝。
- **Boundary**　MUST 讓各能力可獨立使用，只沿具名公開契約單向組合；執行順序、初始化及全域可變狀態不得成為隱性依賴。
- **Dependencies**　遵循[現行架構](../../docs/development/architecture.md)及[依賴白名單](README.md#依賴白名單)。MUST 優先使用 TypeScript 原生推導、泛型、結構型別與判別聯集；需執行期驗證時沿用 Valibot，由同一 Schema 推導對應輸入與輸出型別。
- **Public API**　SHOULD 依能力具名匯出最小介面。MUST 以繁體中文文件註解交代公開契約的語意、限制、用法及不明顯的不變量；變更前核對實際消費者、既有行為、傳輸相容性及影響範圍。
- **Placement**　MUST 先沿用既有語言、框架及來源能力，禁止在 Core 重做框架原生機制。能指出實際消費者或明確全庫需求、共同語意、所有權與可驗證效益時，MAY 抽取技術中立協定或純函式。優先組合既有能力；程式外形相似、目錄預留或假設性需求不足以新增抽象。
- **Naming**　以消費者共同使用的語意命名。MUST NOT 預建通用 Bus、Base Class、CRUD Framework、Service Locator 或通用錯誤框架。
- **Runtime**　純函式對相同輸入 MUST 產生相同結果；I/O 協定與執行分離。禁止引入 TanStack、Firebase、React、LINE SDK、環境讀取、持久化及快取。SHOULD 以直接的函式組合減少間接層；保留信任邊界驗證，依量測消除多餘複製、配置、序列化、重複驗證或同步阻塞。
- **Verification**　沿用架構檢查、型別檢查和受影響消費者的契約測試；純函式以固定輸入驗證，I/O 行為在 Adapter 或實際入口驗證。選測依[現有驗收規則](README.md#機械化驗收)。
