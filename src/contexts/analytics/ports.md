# Analytics 操作、Port 與驗收

**候選契約。** 首切片沒有 Published Event、Consumed Event 或寫入命令。使用 Project 與 Repository 的公開來源查詢，資料映射見 [Context Map](../domain-map.md#候選協作)。現行 Actions 的 [用量契約](../repository/contracts/operations/actions/read-actions-usage.contract.ts) 保留原歸屬。

| 能力 → 用例 → 模型                       | Actor、Resource、Action、Authorization               | Policy、State、Event                                   | Inbound → Outbound／Adapter → Verification                                                                               |
| ---------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| 指標查詢 → 計算一週關閉數 → 口徑／觀測   | 有 Project 及來源讀權的查閱者查 Project 與核定時間窗 | 時窗有界、去重、讀取狀態截至時間明示，無業務異動或事件 | TanStack 查詢與 Valibot → Project 項目及 Repository 仔細授權的狀態查詢 → 兩筆收錄指同一 Issue 只算一筆，撤權後計數不洩漏 |
| 解釋與重算 → 讀定義及重新計算 → 定義版本 | 同作用域讀者查口徑與資料截至時間                     | 說明選取及排除規則，讀取遠端失敗或分頁未完標為不完整   | 同公開查詢輸出 → 注入時鐘及分頁 Adapter → 週界、跨時區、重開、零筆與失敗各有可觀察結果                                   |

超出用例上限時明確拒絕或回報覆蓋。多來源讀取不共享寫入交易。若引入快照，使用 Firebase 原生有界投影，按來源識別、版本與水位提交；失效事件能清快取，資格仍同步重查。UI 可用既有圖表呈現，統計口徑留在 Analytics。

**口徑反例（待驗）。** 一筆 Issue 在窗口內關閉、重開後再關閉，且在來源頁中重複出現。依候選取樣口徑只計一個可讀 Issue。若最後一頁取回失敗，回覆帶不完整狀態。[口徑](language.md)
