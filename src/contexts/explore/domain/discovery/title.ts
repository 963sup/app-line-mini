export type TitledResource = { id: string; title: string }

export function compareByTitle(a: TitledResource, b: TitledResource) {
  return a.title.toLowerCase().localeCompare(b.title.toLowerCase()) || a.id.localeCompare(b.id)
}
