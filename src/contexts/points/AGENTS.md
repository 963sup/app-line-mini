# Points 作用域指引

- **MUST** 新發行者為 Enterprise；Organization 只經當前歸附世代、明確委派、有效 Owner 及本組織名冊發放。User 帳戶按企業與 UID 唯一。
- **MUST** 以 enterpriseId + userId 為帳本一致性邊界，同一交易確認 Account、IAM、委派、餘額、收據及原交易，原子追加不可變 Ledger 並更新 Materialized Balance；按帳戶序號 Cursor Pagination。舊組織帳本唯讀且原鍵不變。
- **MUST NOT** 修改或刪除已成立交易，跨企業混合積分、以 Client 提供餘額取代帳本，或讓委派組織讀取他人企業總餘額及跨組織交易。
- **MUST** 驗證完整沖銷、重送、異動衝突、非負安全整數、撤權、重新歸附及分頁。
- **MUST NOT** 由積分推定貨幣、薪資、出勤、工作完成或履約事實。
