import { collection, doc, getDocsFromServer, limit, query, setDoc } from 'firebase/firestore'
import { firebaseFirestore } from '../../../../../../../infrastructure/integrations/firebase/client/firestore/firebase-firestore.browser.ts'

type IssueTemplate = { id: string; name: string; titles: Array<string> }

function issueTemplateLibrary(subject: string) {
  return collection(firebaseFirestore(), 'users', subject, 'issueTemplates')
}

/** The existing Rules authorize this personal library; only confirmed server reads are shown. */
export async function readPersonalIssueTemplates(subject: string): Promise<Array<IssueTemplate>> {
  const result = await getDocsFromServer(query(issueTemplateLibrary(subject), limit(501)))
  if (result.size > 500) throw new RangeError('Incomplete template library')
  if (result.metadata.hasPendingWrites) throw new Error('Unconfirmed template snapshot')
  return result.docs.map((document) => ({
    id: document.id,
    name: document.get('name'),
    titles: document.get('titles').split('\n'),
  }))
}

/** Keep the same attempt identity and rule-enforced immutable replay. */
export function savePersonalIssueTemplate(
  subject: string,
  id: string,
  template: { name: string; titles: string },
) {
  return setDoc(doc(issueTemplateLibrary(subject), id), template)
}
