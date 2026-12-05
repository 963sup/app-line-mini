import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const shell = readFileSync('dist/client/_shell.html', 'utf8')
const files = new Set(Array.from(shell.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g), match => match[1]))
assert.ok(files.size, 'SPA shell must reference JavaScript')
const bytes = [...files].reduce((total, file) => total + gzipSync(readFileSync('dist/client' + file)).length, 0)
console.log('SPA shell JavaScript (gzip):', bytes, 'bytes')
assert.ok(bytes <= 195_000, 'SPA shell JavaScript exceeds 195,000 compressed bytes')
