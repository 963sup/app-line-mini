---
name: oracles
description: Explore domain invariants, protect refactors, investigate state and replay bugs, and synchronize Oracle Markdown in app-line-mini. Use for $oracles or changes to approved behavioral specifications.
---

# Behavioral Oracles

Read the repository's Codex workflow and applicable Context charter. Use the installed
`node_modules/@tanstack/oracles/skills/oracles-explore/SKILL.md` for exploration
and its matching design and review guidance. Preserve the locked upstream skill.

1. Probe the real public behavior in isolation. Rank candidates by impact, uncertainty and verification cost. Show reproducible findings and distinguish observed behavior from commitments.
2. Obtain approval for new or changed laws. Assign stable, unique IDs. Never weaken rules to make a test pass. Keep unresolved decisions explicit.
3. Put each approved law, its authority and limits in the opening Markdown block of the corresponding `tests/oracles/<context>/<name>.oracle.test.ts`. Start with a standalone /* and close with a standalone */. Include purpose, scope, invariants, transitions, edges, counterexamples, known limits and open decisions. Use the same IDs in oracleProperty. Keep one independent model per decision, deterministic witnesses, generated histories and a calibration for each law.
4. Reproduce confirmed defects in the oracle before changing production. Run the baseline and mutation check. Keep seed, smallest failure and report path. A completed command can still report gaps. Review each one. Report unverified behavior separately.
5. Run `pnpm docs:oracles` then `pnpm check:oracle-docs`. Treat `docs/oracles/<context>/<name>.md` as derived. Review the diff and run lint and type checks. Keep run reports outside Git. New boundaries declare literal owns paths. Run pnpm check:oracles and pnpm test:oracles --seed 42. Never edit the derived catalog by hand.

The IAM boundary covers invitation creation, expiry and source qualification. Preserve existing integration IDs and review tests/oracles/baseline.json when coverage improves. See
`docs/development/workflow/pnpm.md` for commands. Never infer redemption authorization from these domain checks.

## Verification before delivery

Use the exact level-two headings listed in the pnpm guide under Oracle reference checks. Within Laws use one level-three heading per ID, such as `### IAM-INV-01`. Preserve existing IDs across moves. Review the base-to-head diff for deleted, renamed or weakened obligations. Obtain maintainer agreement before changing any approved promise. A passing structural check does not establish semantic equivalence. Follow the GitHub workflow guide for PR approval.
