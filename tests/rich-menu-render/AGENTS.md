# Rich Menu render verification

- **MUST** Derive expectations from versioned menu configuration and source rendering contracts. Compare JSON, PNG and hit-area semantics across official browser exports and CLI renders. Verify dimensions, file size limits, tabs and action mappings against applicable menu definitions. Screenshots cannot replace mechanically decidable assertions.
- **MUST** Keep CLI comparison artifacts in case-owned output directories and clean them after verification.
- **MUST NOT** Treat local rendering success as LINE Channel publication or real-device switching success. [LINE guide](../../docs/development/integrations/line/README.md)
