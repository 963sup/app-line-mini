import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog'
import { Input } from '@/shadcn/components/ui/input'
import { Bookmark } from 'lucide-react'
import { useEffect, useState } from 'react'
import * as v from 'valibot'
import { resourceView, type ResourceView } from '../../../../contexts/explore/contracts/client'
import { Button } from '../../../../shadcn/components/ui/button'

const savedViews = v.array(v.object({ name: v.string(), view: resourceView }))
type SavedViews = v.InferOutput<typeof savedViews>

export function SavedResourceViews({
  subject,
  view,
  onView,
}: {
  subject: string
  view: ResourceView
  onView: (view: ResourceView) => void
}) {
  const key = 'explore.resource-views:' + subject
  const [items, setItems] = useState<SavedViews>([])
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [name, setName] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    try {
      const parsed = v.safeParse(savedViews, JSON.parse(localStorage.getItem(key) ?? '[]'))
      if (!parsed.success) throw new Error('Invalid saved resource views')
      setItems(parsed.output)
      setReady(true)
    } catch {
      setFailed(true)
    }
  }, [key])
  function persist(next: SavedViews) {
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setItems(next)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Bookmark data-icon="inline-start" /> 已儲存檢視
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>已儲存檢視</DialogTitle>
          <DialogDescription>在目前瀏覽器保存篩選條件。</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-wrap items-center gap-2 py-2"
          onSubmit={(event) => {
            event.preventDefault()
            const label = name.trim()
            if (!label || !ready) return
            persist([...items.filter((item) => item.name !== label), { name: label, view }])
            setName('')
          }}
        >
          <label>
            檢視名稱{' '}
            <Input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
          </label>
          <Button type="submit" variant="outline" disabled={!ready || !name.trim()}>
            儲存目前檢視
          </Button>
        </form>
        {failed && <p role="alert">無法存取瀏覽器的已儲存檢視。</p>}
        <ul>
          {items.map((item) => (
            <li key={item.name} className="flex items-center gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setOpen(false)
                  onView(item.view)
                }}
              >
                {item.name}
              </Button>
              <Button
                variant="ghost"
                aria-label={'刪除檢視 ' + item.name}
                onClick={() => persist(items.filter((entry) => entry.name !== item.name))}
              >
                刪除
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
