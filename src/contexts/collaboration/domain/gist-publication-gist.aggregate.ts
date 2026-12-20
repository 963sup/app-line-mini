type GistFields = { title: string; filename: string; content: string; public: boolean }
export type Gist = GistFields & Readonly<{ id: string; revision: number; updatedAt: number }>
export type GistMutation =
  | ({ action: 'create' } & GistFields)
  | ({ action: 'edit'; id: string; revision: number } & GistFields)
  | Readonly<{ action: 'delete'; id: string; revision: number }>

export type GistDecision =
  | { status: 'not-found' }
  | { status: 'conflict'; message: string }
  | { status: 'ok'; id: string; gists: Array<Gist> }

/** 私人項目僅對擁有者顯示，兩種視角均按最近異動排列。 */
export function visibleGists(gists: Array<Gist>, owner: string, subject: string) {
  return gists
    .filter((gist) => owner === subject || gist.public)
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

/** 在同一份帳戶快照判定容量與版本；拒絕時不產生待保存資料。 */
export function changeGist(
  gists: Array<Gist>,
  command: GistMutation,
  newId: () => string,
  now: () => number,
): GistDecision {
  if (command.action === 'create' && gists.length >= 30)
    return { status: 'conflict', message: '每個帳戶最多可保留 30 個 Gists。' }
  const current =
    command.action === 'create' ? undefined : gists.find((gist) => gist.id === command.id)
  if (command.action !== 'create') {
    if (!current) return { status: 'not-found' }
    if (current.revision !== command.revision)
      return { status: 'conflict', message: 'Gist 已更新，請重新載入後再操作。' }
    if (command.action === 'delete')
      return { status: 'ok', id: current.id, gists: gists.filter((gist) => gist.id !== current.id) }
  }
  const { title, filename, content, public: visible } = command
  const gist = {
    id: current?.id ?? newId(),
    revision: (current?.revision ?? 0) + 1,
    updatedAt: now(),
    title,
    filename,
    content,
    public: visible,
  }
  return {
    status: 'ok',
    id: gist.id,
    gists: current ? gists.map((item) => (item.id === gist.id ? gist : item)) : [...gists, gist],
  }
}
