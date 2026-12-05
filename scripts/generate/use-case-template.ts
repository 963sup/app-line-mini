import { readFileSync } from 'node:fs'

const template = readFileSync(
  new URL('./templates/feature/use-case.ts.tpl', import.meta.url),
  'utf8',
)

export function useCaseSource(imports = '', port = false, policy = false) {
  return template
    .replace('{{imports}}', imports)
    .replace('{{actor}}', policy ? 'actor' : '_actor')
    .replace('{{port}}', port ? ', _port: Port' : '')
    .replace(
      '{{policy}}',
      policy ? "  if (!permitted(actor)) throw new Error('操作仍在提案階段')\n" : '',
    )
    .trim()
}
