type InsightRow = { day: string } & Record<string, string | number | null>
type InsightSeries = { label: string; key: string; unit?: string }

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export function downloadData(
  rows: ReadonlyArray<InsightRow>,
  series: ReadonlyArray<InsightSeries>,
) {
  const header = ['UTC', ...series.map((s) => s.label + (s.unit ? ' (' + s.unit + ')' : ''))]
  const csv = [header, ...rows.map((r) => [r.day, ...series.map((s) => r[s.key])])]
    .map((row) =>
      row
        .map((value) => {
          const field = String(value ?? '')
          const prefix = typeof value === 'string' && /^\s*[=+@-]/.test(field) ? "'" : ''
          return '"' + prefix + field.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  save(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), 'insights.csv')
}

// Resolve theme colors and fonts before removing the SVG from its document.
export async function downloadImage(root: HTMLElement | null, format: 'svg' | 'png') {
  const svg = root?.querySelector('svg')
  if (!svg) throw new Error('Chart unavailable')
  const copy = svg.cloneNode(true) as SVGSVGElement
  const nodes = copy.querySelectorAll('*')
  svg.querySelectorAll('*').forEach((el, index) => {
    const style = getComputedStyle(el)
    const target = nodes[index] as SVGElement
    for (const key of [
      'fill',
      'stroke',
      'stroke-width',
      'opacity',
      'color',
      'font-family',
      'font-size',
      'font-weight',
      'text-anchor',
    ]) {
      const value = style.getPropertyValue(key)
      if (value && !value.includes('url(')) target.style.setProperty(key, value)
    }
  })
  const { width, height } = svg.getBoundingClientRect()
  copy.setAttribute('width', String(width))
  copy.setAttribute('height', String(height))
  copy.style.width = width + 'px'
  copy.style.height = height + 'px'
  const background = getComputedStyle(document.body).backgroundColor
  copy.style.backgroundColor = background
  const blob = new Blob([new XMLSerializer().serializeToString(copy)], {
    type: 'image/svg+xml;charset=utf-8',
  })
  if (format === 'svg') return save(blob, 'insights.svg')
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width * 2
    canvas.height = height * 2
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas unavailable')
    context.fillStyle = background
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve))
    if (!png) throw new Error('PNG unavailable')
    save(png, 'insights.png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
