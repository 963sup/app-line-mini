import { createContext, use, useMemo, type ReactNode } from 'react'
import { useLiveQuery } from '@tanstack/react-db'
import { collection } from 'firebase/firestore'
import { firebaseFirestore } from '../../../../infrastructure/integrations/firebase/client/firestore/firestore.browser'
import { firestoreCollection } from '../../../../infrastructure/integrations/firebase/client/firestore/collection.browser'

export type IssueTemplate = { id: string; name: string; titles: string[] }

export function issueTemplateLibrary(subject: string) {
  return collection(firebaseFirestore(), 'users', subject, 'issueTemplates')
}

function templateRows(subject: string) {
  return firestoreCollection<IssueTemplate>(issueTemplateLibrary(subject), (document) => ({
    id: document.id,
    name: document.get('name'),
    titles: document.get('titles').split('\n'),
  }))
}

const TemplateSource = createContext<{
  subject: string
  rows: ReturnType<typeof templateRows>
} | null>(null)

export function IssueTemplateSource({
  subject,
  children,
}: {
  subject: string
  children: ReactNode
}) {
  const source = useMemo(() => ({ subject, rows: templateRows(subject) }), [subject])
  return <TemplateSource value={source}>{children}</TemplateSource>
}

/** All template consumers in this session observe the same lazy Firestore-backed collection. */
export function useIssueTemplates(subject: string) {
  const source = use(TemplateSource)
  if (source?.subject !== subject)
    throw new Error('Issue template source does not match the session')
  const query = useLiveQuery(source.rows)
  return { ...query, error: source.rows.getFailure() }
}
