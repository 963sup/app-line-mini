# 個人資料變更路由

## Purpose

確保個人資料更新只作用於目前主體及指定欄位。

```ts
changeUserProfile('u', renameInput, ports) // → only the rename port for u is called, reply reflects stored outcome
deleteOwnProfile('u', foreignInput, remove) // → no foreign profile removal
```

## Scope

個人檔更名的輸入、回應及與狀態設定、移除之間的寫入隔離。

## Laws

### SOCIAL-PROFILE-01

每次請求只能呼叫指定主體與動作的寫入埠。名稱更新必須依實際儲存結果回覆，不可附帶狀態或刪除寫入。

## Authority

[Social Profile](../../../docs/domain/social.model.md#model)

## Invariants

刪除須明確確認且與目前主體相同。跨主體狀態命令不寫入。不存在的個人檔不會得到更新成功的回應。

## State Transitions

比較已存在、移除後再更新與切換主體的結果。

## Edge Cases

可選欄位缺少、拒絕刪除、狀態主體不符。

## Counterexamples

更名失敗卻回報成功或觸發刪除。

## Known Limitations

驗證用例與埠邊界，交易提交、外部清理及公開資料契約另驗。

## Unresolved Design Decisions

名稱與治理資料的長期分欄責任需另行審查。
