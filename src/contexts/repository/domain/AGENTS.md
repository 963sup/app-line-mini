<a id="repository--作業與觀測"></a>

# Repository · Operations and observations

- **MUST** Let the [Repository model](../model.md) determine Issue identity, repository-local numbering, state, and evidence relationships. Verify that two Projects referencing the same Issue share its source state while retaining their own planning fields.
- **MUST** Distinguish operation intent, execution records, accepted observations, and resource use. Use a successful Run with a rejected or unknown source outcome as a counterexample; verify that it cannot establish resource use, financial approval, or Issue completion.
- **MUST** For location and attendance decisions, check the active [Activity](activity/AGENTS.md) rules and the activation limits for [Action](action/AGENTS.md) and [Geofence](geofence/AGENTS.md).
