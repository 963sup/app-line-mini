# infrastructure

- 由資料所有者定義 Port，Adapter 驗證外部結果，僅傳送核准用途所需資料。重試依供應商協定與副作用是否可安全重送判定。[技術分工](README.md)
- Server 輪詢由 Bootstrap 注入具名工作與停止訊號。循序執行並讓當前工作完成，租約、重送與完成確認由來源交付機制管理。[執行入口](execution/poll.server.ts)
