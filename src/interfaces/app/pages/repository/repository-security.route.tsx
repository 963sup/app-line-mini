import { Suspense } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { House, Scale, ScanSearch, ShieldAlert } from 'lucide-react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { buttonVariants } from '@/interfaces/shadcn/components/ui/button'
import { SecurityPolicy } from '../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context.model'
import {
  RepositoryNavLink,
  repositoryTabs,
} from '../../layouts/repository/repository-navigation-entry.view'

const panels = [
  { id: 'overview', label: m.overview_nav, icon: House },
  { id: 'findings', label: m.security_findings, icon: ScanSearch },
  { id: 'policy', label: m.insight_standards_security, icon: Scale },
  { id: 'advisories', label: m.security_advisories, icon: ShieldAlert },
] as const

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/security')({
  validateSearch: (raw): { panel?: 'findings' | 'policy' | 'advisories' } =>
    raw.panel === 'findings' || raw.panel === 'policy' || raw.panel === 'advisories'
      ? { panel: raw.panel }
      : {},
  component: SecurityPage,
})

const reports = [
  [m.security_advisories, m.security_advisories_help],
  [m.security_reporting, m.security_reporting_help],
] as const
const checks = [
  [m.security_dependencies, m.security_dependencies_help],
  [m.security_code, m.security_code_help],
  [m.security_secrets, m.security_secrets_help],
] as const
const rowStyle =
  'resource-list-row flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-4 text-sm'
const outline = buttonVariants({ variant: 'outline', size: 'sm' })

function SecurityPage() {
  const params = Route.useParams()
  const { subject, ownerId, repositoryId } = useRepositoryPageContext()
  const { panel } = Route.useSearch()
  const selected = panels.find((entry) => entry.id === panel) ?? panels[0]
  const policy = (panel === undefined || panel === 'policy') && (
    <Suspense fallback={<p role="status">{m.loading_version_control()}</p>}>
      <SecurityPolicy
        scope={{ subject, ownerId, repositoryId }}
        overview={!panel}
        openPolicy={(viewOnly) => (
          <RepositoryNavLink
            to={repositoryTabs.security}
            params={params}
            search={{ panel: 'policy' }}
            className={outline}
          >
            {viewOnly ? m.security_view_policy() : m.security_setup()}
          </RepositoryNavLink>
        )}
        openDocuments={(branch) => (
          <RepositoryNavLink
            to={repositoryTabs.documents}
            params={params}
            search={{ branch }}
            className={outline}
          >
            {m.insight_manage_documents()}
          </RepositoryNavLink>
        )}
      />
    </Suspense>
  )
  const rows =
    panel === 'findings' ? checks : panel === 'advisories' ? reports : [...reports, ...checks]
  return (
    <div className="page-split">
      <nav aria-label={m.repository_security_nav()} className="page-subnav">
        {panels.map(({ id, label, icon: Icon }) => (
          <RepositoryNavLink
            key={id}
            to={repositoryTabs.security}
            params={params}
            search={{ panel: id === 'overview' ? undefined : id }}
            activeOptions={{ exact: true, includeSearch: true, explicitUndefined: true }}
            aria-current={selected.id === id ? 'page' : undefined}
            className="inline-flex items-center gap-1.5"
          >
            <Icon className="size-4" aria-hidden="true" />
            {label()}
          </RepositoryNavLink>
        ))}
      </nav>
      <section className="grid min-w-0 gap-4">
        <h2 className="text-lg font-semibold">{selected.label()}</h2>
        {panel === 'policy' ? (
          policy
        ) : (
          <>
            {panel && (
              <p className="text-sm text-muted-foreground">
                {panel === 'findings' ? m.security_no_scans() : m.security_no_reporting()}
              </p>
            )}
            <ul className="resource-list">
              {!panel && <li className={rowStyle}>{policy}</li>}
              {rows.map(([label, help]) => (
                <li className={rowStyle} key={label()}>
                  <div className="min-w-0">
                    <h3 className="font-semibold">
                      {label()} ·{' '}
                      <span className="font-normal text-muted-foreground">
                        {m.security_unconnected()}
                      </span>
                    </h3>
                    <p className="mt-1 text-muted-foreground">{help()}</p>
                  </div>
                  {!panel && label === m.security_advisories && (
                    <RepositoryNavLink
                      to={repositoryTabs.security}
                      params={params}
                      search={{ panel: 'advisories' }}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {m.security_view_advisories()}
                    </RepositoryNavLink>
                  )}
                  {!panel && label === m.security_secrets && (
                    <RepositoryNavLink
                      to={repositoryTabs.security}
                      params={params}
                      search={{ panel: 'findings' }}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {m.security_view_findings()}
                    </RepositoryNavLink>
                  )}
                </li>
              ))}
            </ul>
            {panel === 'advisories' && (
              <RepositoryNavLink
                to={repositoryTabs.security}
                params={params}
                search={{ panel: 'policy' }}
                className={outline + ' justify-self-start'}
              >
                {m.security_view_policy()}
              </RepositoryNavLink>
            )}
          </>
        )}
      </section>
    </div>
  )
}
