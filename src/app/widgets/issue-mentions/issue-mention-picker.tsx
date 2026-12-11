import { useRef, useState } from 'react'
import { ResourceSearch } from '@/app/features/explore'
import { Button } from '@/shadcn/components/ui/button'

export function IssueMentionPicker({
  subject,
  insert,
}: {
  subject: string
  insert: (id: string) => void
}) {
  const [term, setTerm] = useState('')
  const panel = useRef<HTMLDetailsElement>(null)
  return (
    <details ref={panel} className="rounded-md border p-2">
      <summary className="cursor-pointer">提及使用者</summary>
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
              if (panel.current) panel.current.open = false
            }}
          >
            {hit.title}
          </Button>
        )}
      />
    </details>
  )
}
