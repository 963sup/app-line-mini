# Firebase verification

- **MUST** Confirm Auth, Firestore and Storage target the same isolated demo project before starting the specialist runner; reuse the Emulator owned by the enclosing test command and existing wiring.
- **MUST** Verify applicable UID mapping, sessions and resource access through official LINE login and Firebase identity exchange. Compare the same identity across entry points and different owners per source contracts.
- **MUST** Verify Security Rules using corresponding Client SDK identities and actual queries or writes. Admin SDK may only provide applicable setup data and authoritative state checks; it cannot prove Rules enforcement.
- **MUST** Reread created or modified resources through official entry points to verify persistence and identity isolation, not just current page state.
- **MUST** Verify discoverability per actual runner and selection configuration; do not count identity or resource cases not selected by the current command as executed. [Test entry points](../README.md)
