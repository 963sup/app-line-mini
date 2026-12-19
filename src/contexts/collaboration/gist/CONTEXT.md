# Gist charter

The per-user library owns publication, visibility, capacity and revision. Identity and profile existence come from the current account.

account.gist.* via the existing IAM RPC and account bootstrap. accountGistLibraries stays keyed by UID. Read users and the library together. Profile deletion stages library deletion in its current transaction.

[Model](model.md) · [Ports](ports.md) · [Storage](firestore-collections.json)
