# Reliable delivery

- **MUST** Preserve stable event and consumer identity. Check current lease ownership before settlement. Separate accepted, rejected and unconfirmed delivery. Test duplicate and late acknowledgments.
- **MUST NOT** Perform external delivery inside a replayable transaction or infer business completion from transport acceptance.
- **MUST** Gate delayed notifications on current source eligibility, a reserved attempt and an unexpired dispatch window. A bot-scoped diagnostic reservation authorizes only its original response.
- **MUST NOT** Infer consent from an identity proof or switch platforms after rejection, expiry or uncertain delivery.
