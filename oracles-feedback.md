# Oracles exploration feedback

- 2026-12-18 15:00 UTC — Checking the runner before invitation probes. Upstream oracles-explore/SKILL.md §5.3 specifies start/watch, but the latest published 0.0.7 CLI help and packaged guide support a background command with a separate log. Document a version-specific fallback in the upstream guide.
- 2026-12-18 15:16 UTC — During oracles-design §5, a replay reach check caught a missing post-deadline step. The test name identified the condition clearly. A short enumerated example distinguishing deadline from later calls would help.
- 2026-12-18 15:19 UTC — Comparing oracle-gaps results under oracles-design §7. Inserting one identical conflict return renumbered the attempt mismatch mutants from ~7 to ~8. Both still detected. Include the enclosing guard in the key to avoid apparent regressions.
