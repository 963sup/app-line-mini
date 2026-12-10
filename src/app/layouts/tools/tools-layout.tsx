import type { ReactNode } from 'react'

export function ToolsLayout({ backLink, children }: { backLink: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-5">
      {backLink}
      {children}
    </div>
  )
}
