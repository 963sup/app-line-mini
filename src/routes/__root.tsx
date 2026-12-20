import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { NotFoundPage } from '../app/pages/pages-not-found.page'
import styles from '../app/styles/globals.css?url'
import { DocumentLayout } from '../app/layouts/document/document-main.layout'

export const Route = createRootRoute({
  head: () => ({
    links: [{ rel: 'stylesheet', href: styles }],
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'LINE Mini App' },
    ],
  }),
  notFoundComponent: () => <NotFoundPage />,
  shellComponent: ({ children }) => (
    <DocumentLayout head={<HeadContent />} scripts={<Scripts />}>
      {children}
    </DocumentLayout>
  ),
})
