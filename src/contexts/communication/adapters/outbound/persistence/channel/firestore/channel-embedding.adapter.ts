/** Sparse binary concept embedding. Vocabulary is local, deterministic and versioned. */
const concepts = [
  /報價|價錢|費用|多少錢|價格|金額/u,
  /截止|期限|到期|交期/u,
  /負責人|承辦|經手|負責/u,
  /開會|會議|例會/u,
  /延期|推遲|改期/u,
]
export function embedding(text: string) {
  return concepts.map((pattern) => Number(pattern.test(text)))
}
export function similarity(a: Array<number>, b: Array<number>) {
  const norm = Math.sqrt(a.reduce((s, n) => s + n * n, 0) * b.reduce((s, n) => s + n * n, 0))
  return norm ? a.reduce((s, n, i) => s + n * b[i], 0) / norm : 0
}
const words = new Intl.Segmenter('zh-TW', { granularity: 'word' })
export function evidenceTerms(value: string) {
  const text = value.normalize('NFKC').toLowerCase()
  return [
    ...new Set([
      ...embedding(text).flatMap((n, i) => (n ? ['v1:' + i] : [])),
      ...[...words.segment(text)].flatMap((w) => (w.isWordLike ? ['w:' + w.segment] : [])),
    ]),
  ]
}
