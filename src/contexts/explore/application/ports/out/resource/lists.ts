export interface ResourceLists {
  repositories(ownerId: string, subject: string): Promise<{ id: string; name: string }[]>
  projects(
    ownerId: string,
    subject: string,
  ): Promise<{ id: string; ownerId: string; title: string; number: number }[]>
}
