import type { Project } from '../../../domain/project.ts'

export type ListOwnedProjects = (ownerId: string) => Promise<Project[]>
