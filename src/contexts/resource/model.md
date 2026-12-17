# Resource · 領域模型

## 營運投入

依[章程](CONTEXT.md)辨識來源，再用五個問題分析一次作業。表內含候選概念，交付範圍見[產品成果](PRD.md#四類資源的產品成果)。

| 問題 | [Human](domain/human/model.md) | [Financial](domain/financial/model.md) | [Physical](domain/physical/model.md) | [Information](domain/information/model.md) |
| --- | --- | --- | --- | --- |
| Demand 需要什麼？ | 角色、技能、人數、時段 | 用途與金額 | 規格、數量、空間 | 適用內容與版次 |
| Availability 現在可用多少？ | 合格人員與剩餘人時 | 可用額度 | 庫存、設備狀態與時段 | 可存取且仍有效的版本 |
| Commitment 已承諾什麼？ | 指派與排班 | 撥配或預留 | 預約 | 指定引用版次，通常不排他 |
| Usage 實際用了什麼？ | 作業參與 | 支出 | 領用、耗用 | 讀取、引用 |
| Evidence 如何驗證結果？ | 參與紀錄、核定工時 | 裁決、交易紀錄 | 移交、歸還或扣庫紀錄 | 來源、版次與產出 |

逐項確認識別、適用資格、容量單位、治理責任與結果。各來源的所有權、生命週期與一致性邊界不同，四類模型各自定義規則，不共用 Resource 聚合或基底類別。

## 共用設備預約
候選流程。

Repository 為作業提出預約 → 資源來源核對資格與時段；資源來源核對資格與時段 （可承諾）→ 保存預約；資源來源核對資格與時段 （無法承諾）→ 回傳拒絕或衝突；保存預約 → Repository 關聯預約識別。

排他設備的時段衝突與預約成立由設備來源在同一一致性邊界判定。設備、作業與預約各有獨立識別。[清冊領用與歸還](domain/physical/model.md#物品與異動)獨立於預約。

## 人力與簽到

排班配置可投入的人力。技師本人以 Actor 身分對一次作業提出簽到或簽退。接受後由 [Repository Activity](../repository/domain/activity/README.md#spec) 保存觀測事實。人力占用、工時核定與發放資格依各自規則判定。
