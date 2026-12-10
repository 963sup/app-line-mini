# layouts

- **Responsibility**　定義共用的畫面結構。
- **Ownership**　共用導覽外框、側欄、抽屜、內容槽與響應式關係。
- **Boundary**　版型從 props 與插槽接收狀態和操作，頁面維護內容排版，Feature 維護資料互動。
- **Dependencies**　使用公開 Layout、Feature、Widget、Workflow、客戶端契約、共用呈現工具及 shadcn。
- **Public API**　每個共用範圍透過具名 Layout、Entry 與 Context 提供入口，路由透過插槽接入。
- **Placement**　以共用範圍分組，殼層實作、導航、選單與局部 CSS 放在擁有該生命週期的版型目錄。
- **Naming**　以版面責任命名。
- **Runtime**　Shared React。
- **Verification**　依本目錄 README 驗證父子頁、桌面側欄、行動抽屜、鍵盤焦點與 Outlet。

目錄配置、輸入責任與驗收見 [README](README.md)。

- **MUST** 佈局只維護應用或一組主要頁面共用的外框，包括全局導覽、側欄、行動版抽屜、主要內容區與響應式關係。
- **MUST** 由頁面維護內容與排列。網址及返回連結由 Routes 接線，版型提供導覽位置。
- **MUST** 透過 props、插槽或呈現用組合取得外框需要的狀態與操作。路由負責目前區段與導覽，來源 Context 負責身分、權限、資料與操作。
- **MUST** 版型經 Feature 或 Workflow 使用查詢及更新回呼。工作區 shell 負責建立登入範圍的 Query Client 與 Provider。
- **MUST** 修改共用外框時，驗收桌面與行動版的導覽、焦點、目前位置及內容 Outlet。
- **SHOULD** 沿用 `workspace/workspace-layout.tsx`。Mini App 無路徑父路由提供側欄、帳戶切換、內容插槽與目前身分範圍，子頁透過 Outlet 呈現。
- **SHOULD NOT** 僅為消除頁面樣式重複而新增 Layout。
