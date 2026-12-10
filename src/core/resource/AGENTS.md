# resource

- **Responsibility**　定義共用資源識別解析。
- **Ownership**　共用欄位驗證、資源定位字串及既有 ResourceScope 詞彙。
- **Boundary**　實際歸屬與可見範圍由來源用例解析。
- **Dependencies**　Valibot 及 core。
- **Public API**　`input.ts` 的資源欄位、搜尋及操作者一致性解析器；`scope.ts` 的 `resourceKinds`、`ResourceScope`。
- **Placement**　跨資源格式驗證。
- **Naming**　採 resource 與 field 語意。
- **Runtime**　Shared。
- **Verification**　契約測試與型別檢查。

- **MUST** 變更既有 ResourceScope 共同產品詞彙前，依[共用身分與資源](../README.md#共用身分與資源shared-kernel)核對來源 Context、實際消費者及相容性；共用格式或 scope 不授予權限。
