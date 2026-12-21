import { useNavigate } from '@tanstack/react-router'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { returnToLine } from '../../features/iam/launch/iam-launch.entry'

export function QuickReturn() {
  const navigate = useNavigate()
  return (
    <Button
      variant="outline"
      onClick={() => {
        if (!returnToLine()) void navigate({ to: '/home' })
      }}
    >
      {m.quick_return()}
    </Button>
  )
}
