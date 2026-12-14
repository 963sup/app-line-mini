# MINI App 頁面 Routes

此目錄負責 TanStack Directory Routes 的 URL、Path/Search 驗證、Loader、BeforeLoad、導航及頁面組裝。業務互動與資料生命週期由 App 的來源能力持有。

## 目錄樹

```text
_mini-app/
├── browse/
├── dashboard/
├── enterprises/
├── explore/
├── feed/
├── gists/
├── home/
├── notifications/
├── organizations/
├── points/
├── profile/
├── projects/
├── reminders/
├── repositories/
├── rich-menu/
├── search/
├── sponsors/
└── tools/
```

| 位置                                                                              | 責任                            |
| --------------------------------------------------------------------------------- | ------------------------------- |
| `route.tsx`、`index.tsx`                                                          | MINI App 入口、登入後目的地分流與延遲外框         |
| [organizations](organizations/)、[enterprises](enterprises/)、[profile](profile/) | 帳戶與治理路由                  |
| [repositories](repositories/)、[projects](projects/)                              | 具名資源定位                    |
| [tools](tools/)                                                                   | Tools 與隔離 Playground 導航    |
| `-*.ts(x)`                                                                        | 不被掃描為正式 Route 的局部接線 |

`/` 是登入入口；`/home` 是可直接開啟的首頁。既有 `?view=dashboard、notifications 或 profile` 在登入後保留參數與片段並轉址。深層連結不經首頁分流。完成 LIFF 初始化及 Session 驗證後，先解析目的地，再啟動 MiniApp Shell、Account Directory 與資源查詢；一般站內導航沿用同一 Session 與 Query Client。入口不讀取業務資料。

具名 Page 由 [App Pages](../../pages/README.md) 提供。Path/Search 不是授權依據；正式資源讀寫仍由來源操作決定。Loader 只讀取或決定導航，可能因預載重跑。HTTP 與 RPC 位於服務端傳輸入口 [api](../../../routes/api/) 和 [functions](../../../routes/functions/README.md)。

[Page Routes 安置](../README.md) · `AGENTS.md`
