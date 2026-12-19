import { repositoryPath } from '../../../contexts/collaboration/repository/contracts/client'
import { insightSections } from './insight-sections'

/** Stable route templates for repository tabs. Documents are the repository root. */
export const repositoryTabs = {
  location: '/repositories/$ownerId/$repositoryId/location',
  documents: '/repositories/$ownerId/$repositoryId/content/documents',
  slots: '/repositories/$ownerId/$repositoryId/content/slots',
  files: '/repositories/$ownerId/$repositoryId/content/files',
  branches: '/repositories/$ownerId/$repositoryId/content/branches',
  commits: '/repositories/$ownerId/$repositoryId/content/commits',
  fork: '/repositories/$ownerId/$repositoryId/fork',
  issues: '/repositories/$ownerId/$repositoryId/issues',
  pulls: '/repositories/$ownerId/$repositoryId/pulls',
  discussions: '/repositories/$ownerId/$repositoryId/discussions',
  actions: '/repositories/$ownerId/$repositoryId/actions',
  projects: '/repositories/$ownerId/$repositoryId/projects',
  views: '/repositories/$ownerId/$repositoryId/views',
  milestones: '/repositories/$ownerId/$repositoryId/milestones',
  labels: '/repositories/$ownerId/$repositoryId/labels',
  wiki: '/repositories/$ownerId/$repositoryId/wiki',
  pulse: '/repositories/$ownerId/$repositoryId/pulse',
  security: '/repositories/$ownerId/$repositoryId/security',
  settings: '/repositories/$ownerId/$repositoryId/settings',
} as const

/** Keep the same allowlist for outgoing links and incoming short URLs. */
export function isRepositoryTab(section: string): section is keyof typeof repositoryTabs {
  return Object.hasOwn(repositoryTabs, section)
}

export function repositoryDetail(section: string, value: string) {
  if (
    section === 'wiki' &&
    /^[\p{L}\p{N}]+(?:[-_][\p{L}\p{N}]+)*$/u.test(value) &&
    value.length <= 100
  )
    return { section, value } as const
  // Resolve legacy short links to the canonical Actions URL before constructing the mask.
  if ((section === 'actions' || section === 'insights') && value === 'activity')
    return { section: 'actions', value } as const
  if (section === 'insights' && value !== 'pulse' && insightSections.some((s) => s === value))
    return { section, value } as const
  if ((section === 'actions' || section === 'files') && /^[a-f0-9]{64}$/.test(value))
    return { section, value } as const
}

type Names = { username: string; slug: string }
type Scope = Names & { ownerId: string; repositoryId: string }
type Location = { pathname: string; search: Record<string, unknown>; hash: string }

/** Forward only the destination's own filters. The stable route validates their values. */
export function repositoryLocation(
  names: Names,
  section: string,
  detail: string | undefined,
  raw: Record<string, unknown>,
  fragment: string,
) {
  const search: Record<string, unknown> = { workspace: undefined, team: undefined }
  const keep = (...keys: Array<string>) => {
    for (const key of keys) if (Object.hasOwn(raw, key)) search[key] = raw[key]
  }
  switch (section) {
    case 'slots':
    case 'documents':
    case 'branches':
    case 'commits':
    case 'fork':
    case 'pulls':
      keep('branch')
      break
    case 'files':
      if (!detail) keep('branch')
      break
    case 'issues':
      keep('view', 'q', 'state')
      break
    case 'discussions':
      keep('category', 'q', 'state', 'sort')
      break
    case 'security':
    case 'settings':
      keep('panel')
      break
    case 'pulse':
      keep('days')
      break
    case 'actions':
      if (detail === 'activity') keep('session')
      else keep('workflow')
      break
    case 'wiki':
      if (detail) keep('version')
      break
    case 'insights':
      keep('week', 'day', 'weeks')
      break
  }
  const hash =
    (section === 'files' && detail && /^[a-f0-9]{64}$/.test(fragment)) ||
    (section === 'documents' &&
      !detail &&
      /^(?:document\.[A-Za-z0-9][A-Za-z0-9_.-]{0,79}|block\.[A-Za-z0-9][A-Za-z0-9_.-]{0,79}\.[A-Za-z0-9_-]{1,64})$/.test(
        fragment,
      ))
      ? fragment
      : ''
  const path = publicPath(names, section, detail)
  return { search, hash, mask: path && { ...path, search, hash, unmaskOnReload: true } }
}

function publicPath({ username, slug }: Names, section: string, detail: string | undefined) {
  if (detail)
    return {
      to: '/$username/$slug/$section/$number',
      params: { username, slug, section, number: detail },
    } as const
  if (section === 'documents')
    return { to: '/$username/$slug', params: { username, slug } } as const
  // /:username/teams/:slug belongs to Team, even when no Team currently owns the name.
  if (slug === 'teams') return
  return {
    to: '/$username/$slug/$section',
    params: { username, slug, section },
  } as const
}

/** A public mask belongs to one live owner/repository pair, never to a transfer or another target. */
export function repositoryLinkMask(scope: Scope, { pathname, search, hash }: Location) {
  const prefix = repositoryPath(scope) + '/'
  if (!pathname.startsWith(prefix)) return
  const segments = pathname.slice(prefix.length).replace(/\/$/, '').split('/')
  const top = segments.at(0),
    child = segments.at(1),
    last = segments.at(2),
    extra = segments.at(3)
  if (!top || child === '' || last === '' || extra !== undefined) return
  if (top === 'content') {
    if (!child) return repositoryLocation(scope, 'documents', undefined, search, hash).mask
    if (
      child !== 'slots' &&
      child !== 'documents' &&
      child !== 'files' &&
      child !== 'commits' &&
      child !== 'branches'
    )
      return
    if (last !== undefined && (child !== 'files' || !repositoryDetail(child, last))) return
    return repositoryLocation(scope, child, last, search, hash).mask
  }
  if (
    top === 'actions' &&
    child === 'runs' &&
    last &&
    last !== 'activity' &&
    repositoryDetail(top, last)
  )
    return repositoryLocation(scope, 'actions', last, search, hash).mask
  if (
    last !== undefined ||
    top === 'slots' ||
    top === 'documents' ||
    top === 'files' ||
    top === 'commits' ||
    top === 'branches'
  )
    return
  if (child) {
    if (
      (top === 'actions' && child !== 'activity') ||
      repositoryDetail(top, child)?.section !== top
    )
      return
  } else if (!isRepositoryTab(top)) return
  return repositoryLocation(scope, top, child, search, hash).mask
}
