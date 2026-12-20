export type Choice = { groupId: string; policyId: string; name: string; resourceId: string }
export type Session = {
  owner: string
  choices: Array<Choice>
  until: number
  selected: number
  deleting: number | null
  last: number
  ids: Array<string>
}
export type PersonalCommand = {
  action:
    | 'group-id'
    | 'list'
    | 'select'
    | 'add'
    | 'update'
    | 'read'
    | 'delete'
    | 'confirm'
    | 'search'
  text: string
  indices: Array<number>
}
