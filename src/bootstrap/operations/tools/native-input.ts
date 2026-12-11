type Scope = {
  subject: string
  ownerId: string
  repositoryId?: string
  kind: 'task' | 'event' | 'reminder' | 'announcement' | 'expense'
}

type Target = Scope & { id: string }
type DatedTitle = { title: string; date: string | null }
type Announcement = { title: string; body: string }

/** Validated input to the Tools operation. The owner supplies the scope when no Repository is present. */
export type NativeToolsInput =
  | (Scope & { action: 'list'; cursor?: string })
  | (Target & DatedTitle & { action: 'create' })
  | (Target & DatedTitle & { action: 'edit'; expectedTitle: string; expectedDate: string | null })
  | (Target & { action: 'complete' })
  | (Target & { action: 'reopen' })
  | (Target & { action: 'delete' })
  | (Target & { action: 'cancel' })
  | (Target & Announcement & { action: 'publish' })
  | (Target & Announcement & { action: 'revise'; version: number })
  | (Target & { action: 'withdraw'; version: number })
  | (Target & {
      action: 'submit'
      title: string
      amount: string
      currency: 'TWD' | 'JPY' | 'USD'
      evidence: { fileId: string; revisionId: string }
    })
  | (Target & { action: 'approve'; version: number })
  | (Target & { action: 'reject'; version: number })
