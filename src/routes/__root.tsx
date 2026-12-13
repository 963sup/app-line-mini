import * as m from '@/app/i18n/generated/messages.js'
import { createRootRoute, HeadContent, Link, Scripts } from '@tanstack/react-router'
import { NotFoundPage } from '../app/pages/not-found-page'
import styles from '../app/styles/globals.css?url'
import { DocumentLayout } from '../app/layouts/document/document-layout'

export const Route = createRootRoute({
  head: () => ({
    links: [{ rel: 'stylesheet', href: styles }],
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'LINE Mini App' },
    ],
  }),
  notFoundComponent: () => <NotFoundPage backLink={<Link to="/home">{m.back_home()}</Link>} />,
  shellComponent: ({ children }) => (
    <DocumentLayout head={<HeadContent />} scripts={<Scripts />}>
      {children}
    </DocumentLayout>
  ),
})
