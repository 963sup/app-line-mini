import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'

/** One paid read for a bounded upload. A candidate grants no authority to save a template. */
export async function previewIssueTemplate(
  subject: string,
  expectedSubject: string,
  recognize: () => Promise<unknown>,
  parse: (
    output: unknown,
  ) =>
    | { status: 'no-procedures' }
    | { status: 'ok'; template: { name: string; titles: Array<string> } },
) {
  if (!matchesRequiredSubject(subject, expectedSubject)) return { status: 'forbidden' } as const
  return parse(await recognize())
}
