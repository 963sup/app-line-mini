import type { ReactNode } from 'react'
/** Shared repository subsection shell; routes supply navigation and content. */
export function RepositorySectionLayout({
  navigation,
  children,
}: {
  navigation: ReactNode
  children: ReactNode
}) {
  return (
    <div className="page-split repo-split">
      {navigation}
      <div className="repository-content grid min-w-0 gap-4">{children}</div>
    </div>
  )
}
