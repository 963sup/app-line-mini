import { useRepository } from '../repository-use-repository.model'
import { collection, getDocsFromServer, limit, query } from 'firebase/firestore'
import { firebaseFirestore } from '../../../../../infrastructure/integrations/firebase/client/firestore/firebase-firestore.browser.ts'

type IssueTemplate = { id: string; name: string; titles: Array<string> }

export function issueTemplateLibrary(subject: string) {
  return collection(firebaseFirestore(), 'users', subject, 'issueTemplates')
}

export function useIssueTemplates(subject: string) {
  const repository = useRepository()
  return repository.useView('templates', {
    queryKey: repository.sources.templates(subject),
    queryFn: async (): Promise<Array<IssueTemplate>> => {
      const result = await getDocsFromServer(query(issueTemplateLibrary(subject), limit(501)))
      if (result.size > 500) throw new RangeError('Incomplete template library')
      if (result.metadata.hasPendingWrites) throw new Error('Unconfirmed template snapshot')
      return result.docs.map((document) => ({
        id: document.id,
        name: document.get('name'),
        titles: document.get('titles').split('\n'),
      }))
    },
  })
}
