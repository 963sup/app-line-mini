import type { ReactNode } from 'react'

export const NotFoundPage = ({ backLink }: { backLink: ReactNode }) => (
  <>
    <h1>找不到頁面</h1>
    {backLink}
  </>
)
