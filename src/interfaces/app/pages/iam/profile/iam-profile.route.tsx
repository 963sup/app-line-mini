import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { isAccountId } from '../../../../../contexts/governance/contracts/organization-client.api'

export const Route = createFileRoute('/_mini-app/profile')({
  validateSearch: (
    raw,
  ): {
    term?: string
    list?: string
    kind?: string
    language?: string
    sort?: string
    profile?: string
    status?: true
    setting?: 'integrations'
    tab?:
      | 'overview'
      | 'repositories'
      | 'projects'
      | 'following'
      | 'followers'
      | 'stars'
      | 'achievements'
      | 'settings'
  } => ({
    ...Object.fromEntries(
      ['term', 'list', 'kind', 'language', 'sort']
        .filter(
          (key) => raw.tab === 'stars' && typeof raw[key] === 'string' && raw[key].length <= 512,
        )
        .map((key) => [key, raw[key]]),
    ),
    status: raw.status === true ? true : undefined,
    setting: raw.tab === 'settings' && raw.setting === 'integrations' ? 'integrations' : undefined,
    profile: isAccountId(raw.profile) ? raw.profile : undefined,
    tab:
      raw.tab === 'overview' ||
      raw.tab === 'repositories' ||
      raw.tab === 'projects' ||
      raw.tab === 'following' ||
      raw.tab === 'followers' ||
      raw.tab === 'achievements' ||
      raw.tab === 'stars' ||
      raw.tab === 'settings'
        ? raw.tab
        : undefined,
  }),
  beforeLoad: ({ search, location }) => {
    if (
      !search.profile &&
      location.pathname === '/profile' &&
      search.tab === 'settings' &&
      location.hash === 'line-group-settings' &&
      !search.setting
    )
      throw redirect({
        to: '/profile',
        search: { ...search, setting: 'integrations' },
        hash: '',
        replace: true,
      })
    if (search.profile) {
      const params = new URLSearchParams(location.searchStr)
      params.delete('profile')
      throw redirect({
        href:
          '/profile/' +
          encodeURIComponent(search.profile) +
          (params.size ? '?' + params : '') +
          (location.hash ? '#' + location.hash : ''),
        replace: true,
      })
    }
  },
  component: Outlet,
})
