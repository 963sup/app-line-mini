# ADR-0001 四域所有權與共同交易

已採納，2026-12-18 追認。適用於 [Domain Map](../../../src/contexts/domain-map.md) 所列四域。Order 教學例的選型另由其 YAML 控制。

## 背景

同一組名冊曾由多個邊界解讀。將通道或公開路徑當成資料所有者，會讓撤權及重送時的判斷分歧。

## 決策

IAM 納入 Account、Relationship 與 Access。Repository 納入 Content。保留各聚合的獨立版本、公開 ID 和資料鍵。Project 收錄與 Resource 投入維持獨立。群組綁定歸 IAM，通道負責取得證據，各來源決定操作資格。由消費端宣告能力，Bootstrap 只接線。[交易範圍](../../development/architecture.md#共同交易)以單次嘗試為限。

## 替代方案

保留七域會延續跨域名冊協調。集中到通用 Bridge 會混合通道、授權和來源生命週期。採用四域後，域內仍需維護模組界線和獨立測試。

## 影響與驗證

按[遷移計畫](../../development/refactoring.md)核對契約、集合歸屬、撤權、重試及回滾。出現獨立生命週期、不同治理權威或無法共同提交的部署需求時，重新評估邊界並記錄接替決策。
