import { parseSync } from 'vite'

type Node = {
  type?: string
  value?: unknown
  name?: Node | string
  key?: Node
  object?: Node
  property?: Node
  callee?: Node
  start?: number
  [key: string]: unknown
}
const displayAttributes = new Set([
  'aria-label',
  'ariaLabel',
  'aria-valuetext',
  'title',
  'placeholder',
  'alt',
  'label',
  'description',
])
const displayExpressions = new Set([
  'ConditionalExpression',
  'LogicalExpression',
  'BinaryExpression',
  'TemplateLiteral',
  'MemberExpression',
  'ObjectExpression',
  'Property',
  'TSAsExpression',
])
const validators = new Set(['check', 'minLength', 'maxLength', 'regex', 'nonEmpty', 'rawCheck'])
const han = /[\u3400-\u9fff]/u

/** Recognize explicit presentation copy, without translating business identifiers or input data. */
export function unlocalizedCopy(
  file: string,
  source: string,
): Array<{ line: number; text: string }> {
  const parsed = parseSync(file, source)
  if (parsed.errors.length) throw new Error('Unable to parse ' + file)
  const findings: Array<{ line: number; text: string }> = []
  const displayAttribute = (node: Node) =>
    typeof node.name === 'object' &&
    typeof node.name.name === 'string' &&
    displayAttributes.has(node.name.name)
  function visible(node: Node, parents: Array<Node>) {
    if (node.type === 'JSXText') return true
    const index = parents.findIndex((parent) =>
      ['JSXAttribute', 'JSXExpressionContainer', 'JSXElement', 'JSXFragment'].includes(
        parent.type ?? '',
      ),
    )
    if (index >= 0) {
      const boundary = parents[index]
      if (boundary.type === 'JSXAttribute') return displayAttribute(boundary)
      if (boundary.type === 'JSXExpressionContainer') {
        const outer = parents.at(index + 1)
        return (
          (outer?.type !== 'JSXAttribute' || displayAttribute(outer)) &&
          parents
            .slice(0, index)
            .every(
              (parent) =>
                displayExpressions.has(parent.type ?? '') &&
                !(parent.type === 'Property' && parent.key === node),
            )
        )
      }
    }
    // Existing UI schemas are Valibot v.* calls. Reject literal Chinese validation messages,
    // but do not traverse unrelated callbacks, routing or arbitrary domain constants.
    return parents.some(
      (parent) =>
        parent.type === 'CallExpression' &&
        parent.callee?.type === 'MemberExpression' &&
        parent.callee.object?.name === 'v' &&
        typeof parent.callee.property?.name === 'string' &&
        validators.has(parent.callee.property.name),
    )
  }
  function walk(value: unknown, parents: Array<Node> = []) {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value)) {
      for (const item of value) walk(item, parents)
      return
    }
    const node = value as Node
    const text =
      node.type === 'TemplateElement' ? (node.value as { raw?: string } | null)?.raw : node.value
    if (
      ['Literal', 'JSXText', 'TemplateElement'].includes(node.type ?? '') &&
      typeof text === 'string' &&
      han.test(text) &&
      visible(node, parents)
    )
      findings.push({
        line: source.slice(0, node.start ?? 0).split('\n').length,
        text: text.trim(),
      })
    const next = node.type ? [node, ...parents] : parents
    for (const child of Object.values(node))
      if (child && typeof child === 'object') walk(child, next)
  }
  walk(parsed.program)
  return findings
}
