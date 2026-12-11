import { useState } from 'react'
import { ResourceSearch } from '@/app/features/explore'
import { Button } from '@/shadcn/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/shadcn/components/ui/dialog'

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
        提及使用者
      </DialogTrigger>
      <DialogContent className="max-h-[80vh] overflow-auto">
        <DialogTitle>提及使用者</DialogTitle>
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
