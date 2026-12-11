/** Normalizes a title before the draft is written under the project. */
export function draftTitle(input: string) {
  const title = input.trim()
  return title && title.length <= 512 ? title : undefined
}
