# 程式片段 · 領域模型

管理個人片段庫及其發布可見性。

[模組清冊](README.md) · [領域模型](gist.model.md) · [不變量](gist.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

The per-user library owns publication, visibility, capacity and revision. Identity and profile existence come from the current account.

account.gist.* via the existing IAM RPC and account bootstrap. accountGistLibraries stays keyed by UID. Read users and the library together. Profile deletion stages library deletion in its current transaction.

<a id="language"></a>

## 業務用語

Publication. Publication controls disclosure. A revision orders changes to one entry. Capacity is shared across the library.

<a id="model"></a>

## 模型與生命週期

Only the owner sees private entries. Order visible entries by descending update time.

Reject stale edit or delete, missing records and a thirty-first creation. A full library still accepts deletion.

Library is the consistency boundary. A Gist is a revisioned entry. Visibility is a filtered read.

<a id="domain-publication-cases"></a>

## Gist / gist · Personal resource library

Direct references: [manage-gists.ts](../../src/contexts/collaboration/application/gist-manage-gists.command.ts), [gist-library.ts](../../src/contexts/collaboration/ports/outbound/gist-library.out-port.ts).

Author makes public Gist private (author rereads) → Still visible; Author makes public Gist private (previous reader rereads) → Omit the item; Author makes public Gist private (edit using previous version) → Reject overwrite.

- [ ] Check the read scope for non-owners, including operation and test paths.
