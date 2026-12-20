import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import {
  CircleCheck,
  CircleDot,
  FolderGit2,
  MessageSquare,
  PanelsTopLeft,
  UserRound,
  UsersRound,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type {
  GlobalResource,
  SearchHit,
} from '../../../../contexts/governance/contracts/iam-client.api'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@/interfaces/shadcn/components/ui/item'

const presentation = {
  account: [UserRound, '帳戶'],
  organization: [UsersRound, '組織'],
  repository: [FolderGit2, '程式庫'],
  project: [PanelsTopLeft, '專案'],
  issue: [CircleDot, 'Issue'],
  discussion: [MessageSquare, '討論'],
} as const

export function ResourceRow({
  hit,
  children,
}: {
  hit: GlobalResource | SearchHit
  children: ReactNode
}) {
  const [KindIcon, label] = presentation[hit.kind]
  const content = 'repositoryName' in hit ? hit : undefined
  const Icon = content?.closed && hit.kind === 'issue' ? CircleCheck : KindIcon
  return (
    <Item
      render={<li />}
      size="sm"
      variant="default"
      className="resource-list-row items-start rounded-none"
    >
      <ItemMedia variant="icon">
        <Icon aria-hidden="true" />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full wrap-anywhere [&_a]:hover:underline">{children}</ItemTitle>
        <ItemDescription>
          {content && <span className="wrap-anywhere">{content.repositoryName} · </span>}
          {label}
          {'number' in hit && ` #${hit.number}`}
        </ItemDescription>
      </ItemContent>
      {content && (
        <Badge variant={content.closed ? 'secondary' : 'outline'}>
          {content.closed ? msg.closed() : msg.opening()}
        </Badge>
      )}
    </Item>
  )
}
