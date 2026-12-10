import { compareByTitle, type TitledResource } from '../resource/title.ts'

export function matching<T extends TitledResource>(entries: T[], term: string) {
  const needle = term.toLowerCase()
  return entries
    .filter((entry) => entry.title.toLowerCase().includes(needle))
    .sort(compareByTitle)
    .slice(0, 50)
}
