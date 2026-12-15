import { useObservedCollection } from '../../../../infrastructure/integrations/firebase/client/firestore/use-observed-collection.browser.ts'
import { firebaseFirestore } from '../../../../infrastructure/integrations/firebase/client/firestore/firestore.browser.ts'
import { firestoreCollection } from '../../../../infrastructure/integrations/firebase/client/firestore/collection.browser.ts'
import { collection } from 'firebase/firestore'

type IssueTemplate = { id: string; name: string; titles: Array<string> }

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

/** All actual template readers share a source in the current authenticated QueryClient. */
export function useIssueTemplates(subject: string) {
  return useObservedCollection('repository.issue-templates', subject, templateRows)
}
