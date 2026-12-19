# contexts · 架構待辦

## 文件缺口 · 補足應用服務與公開契約的歸屬

[目標範本](ARCHITECTURE.md) 只展示 commands、queries、事件與 Port。[IAM 邀請服務](iam/application/services/grant/invitation-authority.ts) 同時使用領域判斷與來源 Port，無法直接放入純 Domain。

- [ ] 補上按需使用的 application/services/，說明跨用例協作的放置條件。另列 [client.ts](iam/contracts/client.ts)、[application.ts](iam/contracts/application.ts) 和 [persistence.ts](iam/contracts/persistence.ts) 的消費端差異。

**驗收方式**　能從範本定位邀請服務及三類契約，且瀏覽器無法透過公開入口引入持久化實作。

## Repository 多地點

- [x] 加入 [SITE-FENCE-01](../docs/oracles/resource/geofence.md)，覆蓋多圓、邊界、缺值與精度。

## 組織地圖

- [x] 加入 [ORG-MAP-01](../docs/oracles/repository/organization-map.md) 防止受限地點透過群聚和計數曝光。
