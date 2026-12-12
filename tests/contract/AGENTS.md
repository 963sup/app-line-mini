# Contract verification

- **MUST** Derive expectations from published contracts, public platform protocols and pinned SDK versions, not current Adapter or Simulator output.
- **MUST** Verify applicable request/response shapes, identity or credential scope, error mappings and compatibility. For tokens or replay, verify expiry and rejection semantics.
- **SHOULD** Verify external HTTP protocols through actual SDKs or official Adapters against isolated loopback simulators rather than merely replacing tested methods.
- **MUST** Distinguish in-process contract, simulated platform, Emulator and real-platform evidence; success in substitute environments cannot establish production-platform success.
- **MUST** Maintain existing Node test groups by actual I/O and transitive dependencies; directory names cannot classify Emulator-dependent cases as pure. [Test responsibility matrix](../README.md)
