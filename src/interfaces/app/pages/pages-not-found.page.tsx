import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'

/** Unknown paths and unresolved public addresses share one heading and recovery destination. */
export function NotFoundPage({ announce = false }: { announce?: boolean }) {
  const title = <h1>{m.not_found()}</h1>
  return (
    <>
      {announce ? <div role="alert">{title}</div> : title}
      <Link to="/home">{m.back_home()}</Link>
    </>
  )
}
