# 開發與維運指令

- **MUST** 既有 Operation Scaffold 與 API 路由表產生器維持可重現輸出，`--dry-run`／`--check` 不寫目標，失敗傳回非零；其他構件沿用平台原生工具。[命令契約](README.md)
- **MUST NOT** 增設自製生成器、全庫驗收總入口或選測引擎。
- **MUST** 由 package.json 提供具名入口；環境診斷放 check/、本機程序放 dev/、Node 測試分組與清冊放 verify/；由任務依指南選擇原生與具名檢查，保留子程序退出碼與測試隔離。
- **MUST** [LINE 啟動器](dev/line.ts) 預設使用本機模擬器；真機明確選用 --real 並核對專用開發專案與 Bot，模擬器失聯時終止。
