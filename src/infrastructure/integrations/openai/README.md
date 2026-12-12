# OpenAI Integration

OpenAI 整合持有模型請求、Structured Outputs 驗證及具名辨識／解析 Adapter。模型輸出屬待驗證資料，不是領域事實或可執行授權。

## 目錄樹

```text
openai/
├── contract/
└── recognition/
```

| 位置                                                                                                                                                                                                   | 責任                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| [request.server.ts](request.server.ts)                                                                                                                                                                 | 模型請求與技術限制           |
| [structured-response.server.ts](structured-response.server.ts)                                                                                                                                         | 結構化回應與失敗解析         |
| [contract/recognition.server.ts](contract/recognition.server.ts)                                                                                                                                       | 合約辨識                     |
| [recognition](recognition/)                                                                                                                                                                            | 具名辨識與 Issue 模板擷取    |
| [conversation-candidates.server.ts](conversation-candidates.server.ts)、[conversation-media.server.ts](conversation-media.server.ts)、[conversation-summary.server.ts](conversation-summary.server.ts) | 對話候選、媒體及摘要技術接入 |

具體用途、資料授權、來源版本及正式寫入由來源 Context 判定，Bootstrap 注入所需 Port。新增辨識種類時先定位消費用例，沿用共用請求與回應機制，不由模型輸出直接執行命令。

[作用域規則](AGENTS.md) · [平台矩陣](../README.md) · [外部工具測試](../../../../tests/integration/external-tools.test.ts) · [對話驗收](../../../../tests/integration/line-conversation.test.ts)
