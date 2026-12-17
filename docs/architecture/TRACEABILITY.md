# V3 證據與適用邊界

## 已實測的參考行為

對照 Alistair Cockburn 的 [Hexagonal Architecture 原文](https://alistair.cockburn.us/hexagonal-architecture/)，以可替換的輸入、輸出及核心隔離作為本例驗收目標。下列測試名稱對應 verify.py，執行紀錄見 VERIFICATION.txt。

| 編號 | 要求與證據 | 範圍 |
|---|---|---|
| HEX-01 | test_cli 與 test_memory_contract 由 CLI 或測試直接驅動同一 Submit | 兩個入口 |
| HEX-02 | test_memory_contract、test_sqlite_contract 對兩種實作執行同一套契約 | 同一程序，SQLite 使用記憶體資料庫 |
| HEX-03 | test_imports 檢查六個模組靜態匯入，test_isolation_and_immutability 單獨執行領域行為 | 未分析動態載入、跨程序或第三方套件內部 |
| D-11、12、16 | test_invalid_values、test_isolation_and_immutability 及契約測試 | 識別碼、數量、空單、重複提交 |
| D-13、17 | test_failed_write 及契約測試 | 失敗拋錯，成功回傳領域事件，未測跨服務交付 |
| CFG-01 | test_config、test_duplicate_key、test_schema_guards | 實際 YAML、重複鍵、十組不合法選型 |
| DOC-01 | test_documentation | 計算圖與索引數量。交付時另以 Mermaid 11.12.2 實際渲染 |

## DDD 設計審查索引 · 45 項

依 Eric Evans [Domain-Driven Design Reference, 2015](https://www.domainlanguage.com/wp-content/uploads/2016/05/DDD_Reference_2015-03.pdf) 六章目錄，採印刷頁碼。模式名稱與順序依原作 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，中文問題為本文件改寫與延伸。D 編號採頁碼。這是逐項審查入口，並非要求全部實作。除上表實測部分，其餘均待具體專案人工判定適用、排除理由及證據。

<a id="diagram-01"></a>

```mermaid
mindmap
    root((審查章節與架構圖))
        I 模型落地 01–02
        II 建模元件 03–07
        III 可演進設計 04、08
        IV 邊界關係 02
        V 核心提煉 01
        VI 大型結構 全案
```

| ID | 章 · 頁 | 條目 | 專案審查問題 |
|---|---|---|---|
| D-02 | I · 2 | Bounded Context | 哪些詞在 Order 邊界內才有這個意思？ |
| D-03 | I · 3 | Ubiquitous Language | 專家、測試與程式是否同樣使用 Submitted？ |
| D-05 | I · 5 | Continuous Integration | 同一模型的修改能否頻繁合併並跑回歸測試？ |
| D-06 | I · 6 | Model-Driven Design | 程式的提交動作是否表達業務模型？ |
| D-07 | I · 7 | Hands-on Modelers | 參與建模的人有沒有直接檢視行為與程式？ |
| D-08 | I · 8 | Refactoring Toward Deeper Insight | 發現受理不等於付款後，如何修正舊模型？ |
| D-10 | II · 10 | Layered Architecture | 輸入解析、用例、規則、儲存是否可各自變更？ |
| D-11 | II · 11 | Entities | 訂單改變狀態後是否維持原識別碼？ |
| D-12 | II · 12 | Value Objects | 兩個同值的 OrderId 能否互換？ |
| D-13 | II · 13 | Domain Events | 是否只在成功後才對外回傳已發生的事實？ |
| D-14 | II · 14 | Services | 是否有無法自然歸屬物件的領域運算？ |
| D-15 | II · 15 | Modules | 模組名稱能否說明其業務責任？ |
| D-16 | II · 16 | Aggregates | 哪個根負責拒絕空訂單？ |
| D-17 | II · 17 | Repositories | 用例能否不寫 SQL 而載入聚合？ |
| D-18 | II · 18 | Factories | 建立規則複雜到需要獨立工廠了嗎？ |
| D-20 | III · 20 | Intention-Revealing Interfaces | submit 是否比 updateStatus 更能表達意圖？ |
| D-21 | III · 21 | Side-Effect-Free Functions | 嘗試提交是否保留原物件？ |
| D-22 | III · 22 | Assertions | 非法狀態在哪個入口被拒絕？ |
| D-23 | III · 23 | Standalone Classes | Order 能否不載入資料庫獨立運作？ |
| D-24 | III · 24 | Closure of Operations | 狀態轉換回傳同型別是否讓推理更容易？ |
| D-25 | III · 25 | Declarative Design | 哪些規則能以清單或條件宣告？ |
| D-26 | III · 26 | Drawing on Established Formalisms | 是否已有經驗證的數學或狀態模型可用？ |
| D-27 | III · 27 | Conceptual Contours | 哪些規則會一起變動而應置於同一邊界？ |
| D-29 | IV · 29 | Context Map | 圖上游、下游與實際團隊責任是否相符？ |
| D-30 | IV · 30 | Partnership | 雙方是否願意同步交付及排程？ |
| D-31 | IV · 31 | Shared Kernel | 共用模型最小範圍與共同審查方式為何？ |
| D-32 | IV · 32 | Customer/Supplier Development | 下游需求如何納入上游排程？ |
| D-33 | IV · 33 | Conformist | 接受上游語言的成本是否低於翻譯？ |
| D-34 | IV · 34 | Anticorruption Layer | 外部 Subject 如何轉成本地身分？ |
| D-35 | IV · 35 | Open-host Service | 多個下游是否需要穩定公開的介面？ |
| D-36 | IV · 36 | Published Language | OrderAcceptedV1 的契約如何演進？ |
| D-37 | IV · 37 | Separate Ways | 獨立實作是否比整合更划算？ |
| D-38 | IV · 38 | Big Ball of Mud | 哪些既有混亂模型須隔離以免擴散？ |
| D-40 | V · 40 | Core Domain | 訂單受理是否確為競爭優勢？ |
| D-41 | V · 41 | Generic Subdomains | 哪些能力可直接採購？ |
| D-42 | V · 42 | Domain Vision Statement | 團隊能否一句話說明受理的價值？ |
| D-43 | V · 43 | Highlighted Core | 哪些規則值得最高密度的測試？ |
| D-44 | V · 44 | Cohesive Mechanisms | 通用計算能否移出核心決策？ |
| D-45 | V · 45 | Segregated Core | 核心能否獨立於外部技術演進？ |
| D-46 | V · 46 | Abstract Core | 是否有跨實作穩定存在的核心抽象？ |
| D-48 | VI · 48 | Evolving Order | 如何在模型改變時調整整體結構？ |
| D-49 | VI · 49 | System Metaphor | 團隊共用的比喻會誤導哪些情況？ |
| D-50 | VI · 50 | Responsibility Layers | 不同層級的業務決策由誰負責？ |
| D-51 | VI · 51 | Knowledge Level | 哪些經常改變的規則需要獨立建模為設定？ |
| D-52 | VI · 52 | Pluggable Component Framework | 替換元件的穩定協定和治理成本為何？ |
