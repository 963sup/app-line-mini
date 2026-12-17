export const issueViews = ['all', 'assigned', 'created', 'mentioned', 'recent'] as const
export type IssueView = (typeof issueViews)[number]
