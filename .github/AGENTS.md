# GitHub configuration

- **MUST** Use named project commands and isolated environments for routine verification. Release only from trusted branches after prerequisite checks pass for the same SHA, using the corresponding release environment and least privilege.
- **MUST NOT** Expose production secrets or release capabilities to untrusted PR code, or secrets in logs or artifacts. [Verification and release](README.md)
- **MUST** Follow the [CI responsibilities](../docs/development/github.md#ci-責任邊界). List independent checks explicitly in Verification and keep release permissions separate.
- **MUST NOT** Depend on a local all-in-one orchestrator or claim full verification before CI runs successfully.
