/** Checks an optional request binding against an already authenticated subject. */
export function matchesExpectedSubject(subject: string, expectedSubject: string | undefined) {
  return expectedSubject === undefined || expectedSubject === subject
}

/** Checks a required transport binding; missing values fail closed. */
export function matchesRequiredSubject(subject: string, expectedSubject: unknown) {
  return typeof expectedSubject === 'string' && expectedSubject === subject
}
