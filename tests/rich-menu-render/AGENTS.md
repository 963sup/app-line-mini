# Rich Menu render verification

- **MUST** Derive expectations from versioned menu configuration and source rendering contracts; compare JSON, PNG and hit-area semantics through official browser exports and CLI renders.
- **MUST** Verify image dimensions, file size limits, tabs and action mappings per applicable menu definitions; screenshots cannot replace mechanically decidable output assertions.
- **MUST** Keep CLI comparison artifacts in case-owned output directories and clean them after verification.
- **MUST NOT** Treat local rendering success as LINE Channel publication or real-device switching success. [LINE guide](../../docs/development/line.md)
