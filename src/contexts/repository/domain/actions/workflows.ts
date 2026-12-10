export function visibleWorkflowIds(directory: readonly { id: string }[], workflow?: string) {
  return directory.filter(({ id }) => workflow === undefined || workflow === id).map(({ id }) => id)
}
