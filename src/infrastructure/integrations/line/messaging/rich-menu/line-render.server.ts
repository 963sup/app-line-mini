import type { ReactElement } from 'react'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { Resvg } from '@resvg/resvg-js'
import satori from 'satori'
import { isMenuIcon, menuArtwork } from './line-artwork.protocol.ts'
import type { CompiledMenu, Tile } from './line-grid.protocol.ts'

const require = createRequire(import.meta.url)
const ranges: Record<string, string> = require('@fontsource/noto-sans-tc/unicode.json')
const subsets = Object.entries(ranges).map(([name, range]) => ({
  name: name.replace(/^\[(.*)\]$/, '$1'),
  points: range.split(',').map((part) => {
    const [first, last = first] = part.trim().replace(/^U\+/i, '').split('-')
    return [parseInt(first, 16), parseInt(last, 16)] as const
  }),
}))

/** Render a compiled page without recomputing its actions or layout. No LINE side effects. */
export async function renderRichMenu(menu: CompiledMenu) {
  return {
    definition: menu.definition,
    ...(await renderArtwork(
      menu.panels.map(({ tile }) => tile),
      menuArtwork(menu),
      menu.definition.size,
    )),
  }
}

async function renderArtwork(
  tiles: ReadonlyArray<Pick<Tile, 'title' | 'icon'>>,
  artwork: ReactElement,
  dimensions: { width: number; height: number },
) {
  const points = new Set(
    tiles.flatMap(({ title, icon }) =>
      Array.from(title + (isMenuIcon(icon) ? '' : icon), (character) => character.codePointAt(0)!),
    ),
  )
  const used = subsets.filter(({ points: candidateRanges }) =>
    [...points].some((point) => candidateRanges.some(([from, to]) => from <= point && point <= to)),
  )
  for (const point of points) {
    if (
      !used.some(({ points: candidateRanges }) =>
        candidateRanges.some(([from, to]) => from <= point && point <= to),
      )
    )
      throw new Error('Rich Menu 字型缺少字元：' + String.fromCodePoint(point))
  }
  const fonts = await Promise.all(
    used.map(async ({ name }) => ({
      name: 'Noto Sans TC ' + name,
      data: await readFile(
        require.resolve('@fontsource/noto-sans-tc/files/noto-sans-tc-' + name + '-400-normal.woff'),
      ),
      weight: 400 as const,
    })),
  )
  const svg = await satori(artwork, { ...dimensions, fonts })
  const png = new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng()
  if (png.length > 1024 * 1024) throw new Error('無法匯出 1 MB 以內的 PNG')
  return { svg, png }
}
