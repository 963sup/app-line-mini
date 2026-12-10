# dependencies

- **Responsibility**　組裝需要跨域協作的具體 Port。
- **Ownership**　依賴提供者與涉及具體資料交易的組裝。
- **Boundary**　跨域交易接線只委派各資料所有者的操作，單域持久化 Adapter 歸 Infrastructure。
- **Dependencies**　使用公開 persistence 契約、基礎設施與其他接線。
- **Public API**　具名 .server.ts provider。
- **Placement**　同一交易委派多個 Context 的讀寫責任。
- **Naming**　以 Context 和能力命名。
- **Runtime**　Server。
- **Verification**　`pnpm firebase:exec 'node --test tests/integration/ownership.test.ts'` 為跨域交易範例，另選受影響集合的整合案例。

- **MUST** 對本層現有 Firestore 接線同樣遵守 [資料存取與交易規則](../../infrastructure/persistence/AGENTS.md#資料存取與交易)；強一致的跨域操作在同一有效交易範圍委派各資料所有者，禁止讓交易物件逸出回呼或以多筆獨立提交取代必要原子性。
