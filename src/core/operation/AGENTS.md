# Operation Protocol

- **MUST** 依 [Operation 契約規範](README.md) 維護跨傳輸的框架中立結構，具名 Operation ID、Schema 與用例由來源 Context 持有。
- **MUST NOT** 在 Core 定義具體業務意圖、資源資格、Handler 分派或平台接線；相容的具名分派不代表可新增跨域通用操作。
- **MUST** 變更共用操作協定時核對所有受影響消費者及既有契約檢查。
