import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'

export const NotFoundPage = ({ backLink }: { backLink: ReactNode }) => (
  <>
    <h1>{m.not_found()}</h1>
    {backLink}
  </>
)
