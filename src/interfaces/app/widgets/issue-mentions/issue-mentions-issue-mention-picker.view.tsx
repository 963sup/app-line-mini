import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import { ResourceSearch } from '@/interfaces/app/widgets/resource-search/resource-search-public.entry'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/interfaces/shadcn/components/ui/dialog'

/** Use the same account picker for both collaboration resources, without nesting search forms. */
export function IssueMentionPicker({
  subject,
  insert,
}: {
  subject: string
  insert: (id: string) => void
}) {
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" size="sm" />}>
        {m.mention_user()}
      </DialogTrigger>
      <DialogContent className="max-h-[80vh] overflow-auto">
        <DialogTitle>{m.mention_user()}</DialogTitle>
        <div onSubmit={(event) => event.stopPropagation()}>
          <ResourceSearch
            subject={subject}
            term={term}
            onSearch={setTerm}
            kind="account"
            renderHit={(hit) => (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  insert(hit.id)
                  setTerm('')
                  setOpen(false)
                }}
              >
                {hit.title}
              </Button>
            )}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
