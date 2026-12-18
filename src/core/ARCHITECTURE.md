# 共用協定 · 目標架構

只收納跨 Context 具有相同語義的純型別、驗證與協定。

## 目標目錄

```text
src/core/
├── identity/  主體識別與身分證據型別
├── authorization/  授權判斷共用語彙
├── resource/  資源識別與輸入契約
├── operation/  具名操作與傳輸需求
├── query/  查詢、分頁與結果契約
├── event/  事件封裝與來源識別
├── transaction/  不透明交易範圍與工作單元協定
└── time/  時間表示與純運算
```

## 依賴邊界

僅依賴層內純協定。外部套件例外限 resource/input.ts 的純 Valibot 驗證。禁止匯入業務模型、環境設定或 SDK。

## 歸屬範例

Operation 的驗證需求描述傳輸前提。某位成員能否修改特定資源，仍由來源 Context 決定。
