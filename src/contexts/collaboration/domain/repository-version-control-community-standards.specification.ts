import type { Commit } from './repository-version-control-commit.entity.ts'

/** The security page and the standards checklist share the same nonempty data documents. */
export function securityPolicies(commit: Commit | undefined) {
  return (
    commit?.snapshot.flatMap((entry) =>
      entry.kind === 'data' && /^security(?:\.md)?$/i.test(entry.resourceId) && entry.content.trim()
        ? [{ name: entry.resourceId, content: entry.content }]
        : [],
    ) ?? []
  )
}

/** Presence check, not certification of document quality. Only default-branch data counts. */
export function communityStandards(commit: Commit | undefined, description: string | undefined) {
  const names = new Set(
    commit?.snapshot
      .filter((entry) => entry.kind === 'data' && entry.content.trim())
      .map((entry) => entry.resourceId.toLowerCase()) ?? [],
  )
  const exists = (...paths: Array<string>) => paths.some((path) => names.has(path))
  return [
    { name: 'Description', present: Boolean(description?.trim()) },
    { name: 'Accessibility', present: exists('accessibility', 'accessibility.md') },
    { name: 'README', present: exists('readme', 'readme.md') },
    { name: 'Code of conduct', present: exists('code_of_conduct', 'code_of_conduct.md') },
    { name: 'Contributing', present: exists('contributing', 'contributing.md') },
    { name: 'License', present: exists('license', 'license.md', 'license.txt') },
    { name: 'Security policy', present: securityPolicies(commit).length > 0 },
    { name: 'Issue template', present: exists('issue_template', 'issue_template.md') },
    {
      name: 'Pull request template',
      present: exists('pull_request_template', 'pull_request_template.md'),
    },
  ]
}
