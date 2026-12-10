import type { ReactNode } from 'react'
export function ActionsLayout({
  navigation,
  children,
}: {
  navigation: ReactNode
  children: ReactNode
}) {
  return (
    <div className="page-split">
      {navigation}
      <div className="repository-content grid min-w-0 gap-4">{children}</div>
    </div>
  )
}
