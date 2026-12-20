# Development and operations commands

## Command contracts and responsibilities

- **MUST** Place scripts per the [command responsibility matrix](README.md); expose named public commands in package.json.
- **MUST NOT** Own product business rules, test assertions or simulated data in scripts.
- **MUST NOT** Make production runtime depend on scripts.
- **SHOULD** Prefer native platform CLIs, framework capabilities and existing commands.
- **MUST** Confirm existing capabilities and native tools are insufficient before adding scripts.
- **MUST NOT** Create duplicate entry points or unnecessary wrappers for the same responsibility.
- **MUST NOT** Add generic task frameworks, repository-wide verification orchestrators or test-selection engines.
- **MUST NOT** Add custom generators beyond the authorized diagram and Oracle documentation catalogs in verify/.
- **MUST NOT** Formalize one-off operations as scripts without recurring need.
- **MUST** Place environment diagnostics in check/, local processes in dev/, and Node test grouping and inventories in verify/.

## Command behavior and output

- **MUST** Define inputs, runtime, outputs, side effects and failure conditions.
- **MUST** Preserve subprocess exit codes and diagnostics. Return a nonzero exit code on failure.
- **MUST NOT** Swallow errors, conceal failures or lower verification requirements.
- **MUST** Preserve reproducible outputs of the existing Operation Scaffold and API route inventory generator.
- **MUST** Keep `--dry-run`, `--check` and `--list` read-only.

## Verification and test selection

- **MUST** Keep named checks independently executable and Node test groups complete and mutually exclusive.
- **MUST** Select checks per task impact and risk.
- **MUST NOT** Replace native runner selection with custom scheduling logic.

## Process and environment isolation

- **MUST** Manage the lifecycle of owned subprocesses, environments and temporary resources.

## LINE development environment

- **MUST** Default the [LINE launcher](dev/dev-line.tool.ts) to the local simulator and stop on disconnection. For explicit `--real` runs, verify the dedicated development project and Bot.
- **MUST NOT** Automatically fall back to production services.
