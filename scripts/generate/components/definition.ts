// Metadata is shared by the planner, CLI help and the architecture acceptance matrix.
export interface ComponentDefinition {
  directory: string
  purpose: string
  acceptance: string
  source: string
  staticView?: true
  publicDataType?: true
  outboundPort?: true
  extension?: '.tsx' | '.server.ts'
  owner?: 'integration'
  implementsPort?: { kind: string; typeArguments: Readonly<Record<string, string>> }
}

export function component(
  directory: string,
  purpose: string,
  acceptance: string,
  source: string,
  traits?: Pick<ComponentDefinition, 'staticView' | 'publicDataType' | 'outboundPort'>,
): ComponentDefinition {
  return { directory, purpose, acceptance, source, ...traits }
}

export const repositoryInterfaceSource = `export interface {{Name}}<Id, Aggregate> {
  find(id: Id): globalThis.Promise<Aggregate | undefined>
  save(aggregate: Aggregate): globalThis.Promise<void>
}`
