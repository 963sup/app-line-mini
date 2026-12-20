# engagement

[領域索引](../../../docs/domain/README.md) · [架構](../ARCHITECTURE.md) · [區域規則](AGENTS.md)

## 公開資料與社交關係

[模型](../../../docs/domain/social.model.md) · [不變量與驗收](../../../docs/domain/social.invariants.md)

## 成就

[模型](../../../docs/domain/recognition.model.md) · [不變量與驗收](../../../docs/domain/recognition.invariants.md)

## Recognition adapters

[Document requests](adapters/outbound/recognition/recognition-document-request.adapter.ts) map authorized data to recognition tasks. Bootstrap injects the provider. The source decides whether to accept a candidate.
