const ownerScope = (subject: string) => ['project.list-my-projects', subject] as const

export const projectKeys = {
  ownerScope,
  list: (subject: string, ownerId: string) => [...ownerScope(subject), ownerId] as const,
}
