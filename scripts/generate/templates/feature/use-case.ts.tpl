{{imports}}
export function execute({{actor}}: { subject: string } | undefined, _input: unknown{{port}}): { status: string } {
{{policy}}  throw new Error('操作仍在提案階段')
}
