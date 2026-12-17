# OpenAI Integration

[現行架構 · 外部 SDK 套件](../../../../docs/development/architecture.md#外部-sdk-套件)

- 來源確認用途與資料授權後呼叫摘要 Adapter → structuredResponse 組裝 schema；structuredResponse 組裝 schema → requestOpenAI 與 readStructuredOutput；requestOpenAI 與 readStructuredOutput （拒絕或未完成）→ 回報失敗，無可採用的候選。
- requestOpenAI 與 readStructuredOutput （輸出完整）→ 符合實際資料結構？；符合實際資料結構？ （否）→ 回報失敗，無可採用的候選；符合實際資料結構？ （是）→ 來源用例核對授權與版本，決定是否採用。

模型輸出只供審核，不能直接成為領域事實或觸發命令。

[請求限制](request.server.ts) · [回應解析](structured-response.server.ts) · [辨識與 Issue 模板](recognition/) · [候選](conversation-candidates.server.ts) · [媒體](conversation-media.server.ts) · [摘要](conversation-summary.server.ts)

Bootstrap 注入消費用例所需的 Port。新增辨識種類時沿用共用請求與回應機制。

[作用域規則](AGENTS.md) · [平台矩陣](../README.md) · [外部工具測試](../../../../tests/integration/external-tools.test.ts) · [對話驗收](../../../../tests/integration/line-conversation.test.ts)
