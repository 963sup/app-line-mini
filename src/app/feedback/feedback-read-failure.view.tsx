import * as m from '../i18n/generated/messages.js'
import { Button } from '../../shadcn/components/ui/button'

/** Show a public read error. The owning view decides which authorized read to repeat. */
export function ReadFailure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <p role="alert">
      {message}{' '}
      <Button size="sm" variant="outline" onClick={onRetry}>
        {m.retry()}
      </Button>
    </p>
  )
}
