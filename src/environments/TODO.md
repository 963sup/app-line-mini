# environments · 架構待辦

## 文件缺口 · 補足公開且跨執行環境的設定分類

[目標樹](ARCHITECTURE.md) 將 public/ 描述為瀏覽器設定，shared/ 只列解析器與型別。[line.ts](environment-line.config.ts) 的公開入口同時供瀏覽器與伺服器使用，與讀取 import.meta.env 的 [client.browser.ts](environment-client.browser.ts) 不同。

- [ ] 明列 shared/ 可容納不讀環境的公開常數和解析器，public/ 放瀏覽器專用讀取，server/ 放伺服器設定。

**驗收方式**　兩端皆可取得相同 LINE 公開入口，瀏覽器依賴鏈不包含 [server.server.ts](environment-server.server.ts)。
