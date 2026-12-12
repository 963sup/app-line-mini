# Workflow

- **MUST** 依 [Workflow 導覽](README.md) 以具名來源 Feature 組合可分步旅程，持有步驟、局部成功、重送識別、恢復及跨域快取協調。
- **MUST** 在重試或中斷恢復前重讀已提交結果；不可接受部分成功的工作交由服務端共同交易。
- **MUST NOT** 直接依賴 RPC、平台 SDK、私有 Feature 實作、Page、Layout 或 Widget，或在 Workflow 重新判定業務授權與交易不變量。
- **MUST** 以具名 index.ts 公開本旅程；驗收成功、適用的部分失敗與重送。
