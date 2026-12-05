import type { AssignmentNotice } from '../../../contracts/index.ts'
export type ReadInbox = () => Promise<AssignmentNotice[]>
