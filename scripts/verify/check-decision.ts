import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const template = readFileSync(new URL('../generate/templates/documents/feature-contract.md', import.meta.url), 'utf8')
function rows(markdown: string) {
  return markdown.split('\n').filter(line => line.startsWith('|')).map(line =>
    line.slice(1, -1).split('|').map(cell => cell.trim()))
}
const fields = rows(template).filter(([, value]) => value?.startsWith('〈')).map(([key]) => key)
export function checkDecision(path: string, markdown: string) {
  const actual = rows(markdown)
  for (const key of fields) {
    const matches = actual.filter(([field]) => field === key)
    assert.equal(matches.length, 1, path + ' 需要一筆決策：' + key)
    const answer = matches[0][1]
    assert.ok(answer && !answer.includes('〈') && !answer.includes('待填'), path + ' 未完成：' + key)
  }
}
