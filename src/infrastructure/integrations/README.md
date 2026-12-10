# 平台與外部能力

Firebase 的 SDK、部署及模擬器歸屬見 [Firebase 整合](firebase/README.md)。

```text
src/infrastructure/integrations/
├── AGENTS.md
├── README.md
├── cwa/
├── firebase/
├── google-maps/
├── line/
└── openai/
```

定位工具直接使用瀏覽器 Geolocation API。[定位工具](../../app/features/tools/geolocation/index.ts)

新增平台時沿用該平台的具名目錄，按支援的能力分模組。需要瀏覽器和伺服器版本時以實際執行邊界拆分，例如 Firebase Firestore 的 `firestore.browser.ts` 與 `firestore.server.ts`。平台專屬資料留在 Integration，業務輸入、結果和資源授權由來源 Context 擁有。 [Infrastructure](../README.md) · [Composition](../../bootstrap/README.md)

## 驗收

`pnpm check:architecture` 與 `pnpm check:bundle` 驗證模組和瀏覽器邊界。依能力以測試或本機模擬器核對協定輸入、結果、失敗與恢復。外部平台要求補正式入口驗收時依各平台指引執行。 [Firebase](firebase/README.md) · [LINE 整合架構](line/README.md)
