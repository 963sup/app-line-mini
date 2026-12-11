# persistence

- **MUST** 依授權、排序及分頁語意限定讀取，核對缺值、null、版本及不存在的文件；將可能競態的檢查及寫入放進同一交易。
- **MUST** 交易回呼可重跑，外部效果交給提交後的工作。[Firestore 接線](../integrations/firebase/README.md)
