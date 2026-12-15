export type TitledResource = { id: string; title: string }

export function compareByTitle(a: TitledResource, b: TitledResource) {
  return a.title.toLowerCase().localeCompare(b.title.toLowerCase()) || a.id.localeCompare(b.id)
}

export function matching<T extends TitledResource>(entries: Array<T>, term: string) {
  const needle = term.toLowerCase()
  return entries
    .filter((entry) => entry.title.toLowerCase().includes(needle))
    .sort(compareByTitle)
    .slice(0, 50)
}
