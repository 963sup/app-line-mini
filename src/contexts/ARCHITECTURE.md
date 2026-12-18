# 業務邊界 · 目標架構

依業務語言與資料所有權劃分 Context。每個 Context 獨立決定可見性、合法狀態轉換與原子寫入範圍。

## 目標目錄

```text
src/contexts/
├── iam/  身分、帳號與成員資格
├── project/  專案與協作規劃
├── repository/  儲存庫及其協作資源
└── resource/  資源本身的生命週期與治理
```

## 單一 Context 的內部結構

以下以 repository 為例。其他 Context 依實際操作採用相同分層，沒有事件消費者時省略事件處理目錄。

```text
src/contexts/repository/
├── domain/  聚合、值物件與不變條件
├── application/  用例與協作
│   ├── commands/  狀態變更
│   ├── queries/  授權後的讀取
│   ├── event-handlers/  可延後的事件處理
│   └── ports/  消費端定義的契約
│       ├── in/  具名意圖
│       └── out/  儲存與外部能力
└── contracts/  對外公開的資料契約
    └── operations/  具名操作的輸入與結果
```

## 依賴邊界

Application 使用本域 Domain 與 Port。Domain 僅依賴本域模型和允許的 Core 協定。跨域僅可使用逐項核准的公開契約。

## 歸屬範例

查詢儲存庫列表時，來源用例決定可見集合與計數。投影、快取與 UI 篩選無權擴大集合。
