export function privateAccess(
  subject: string,
  owner: string,
  policy: string,
  expected: string,
  permitted: boolean,
) {
  return !!subject && subject === owner && policy === expected && permitted
}
