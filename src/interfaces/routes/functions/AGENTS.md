# RPC Server Functions

- **MUST** Keep this directory documentation-only; do not put executable RPC modules here.

- **MUST** Place .functions.ts by source Context and named capability per [RPC guide](README.md); wire through source Schemas, trusted Principals and named Bootstrap operations.
- **MUST NOT** Access databases directly, trust user-provided identity or let generic RPC dispatch define domains in Server Functions.
- **MUST** Verify Operation IDs, inputs/outputs, legal actions, compatible entry points and official authorization behavior when changing RPC.
