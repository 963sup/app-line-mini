export type RepositoryLink = { projectId: string; repositoryId: string; action: 'link' | 'unlink' }
export type WriteRepositoryLink = (link: RepositoryLink) => Promise<boolean>
