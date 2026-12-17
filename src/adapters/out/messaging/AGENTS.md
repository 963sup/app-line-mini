# Reliable delivery

- **MUST** Preserve stable event and consumer identity. Check current lease ownership before settlement. Separate accepted, rejected and unconfirmed delivery. Test duplicate and late acknowledgments.
- **MUST NOT** Perform external delivery inside a replayable transaction or infer business completion from transport acceptance.
