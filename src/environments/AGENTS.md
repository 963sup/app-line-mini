# environments

- **MUST NOT** Construct clients, call services or decide business eligibility. Expose validated configuration to the corresponding runtime only.

- **MUST** Treat VITE_ variables and public LINE entry points as browser-visible configuration. Before additions or renames, verify consumers, missing-value behavior and deployment scope. Inject server credentials only through the corresponding environment.
