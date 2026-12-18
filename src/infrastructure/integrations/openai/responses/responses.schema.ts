export function structuredText(name: string, schema: object) {
  return { format: { type: 'json_schema', name, strict: true, schema } } as const
}
