import { Link } from '@tanstack/react-router'
import { PlaygroundJourneyPage } from '../../../app/pages/tools/playground-journey-page'
import { DemoPage } from '../../../app/pages/tools/demo-page'

export function DemoRoute({
  organizationId,
  enterpriseId,
  repositoryId,
  projectNumber,
  appointmentId,
}: {
  organizationId?: string
  enterpriseId?: string
  repositoryId?: string
  projectNumber?: string
  appointmentId?: string
}) {
  const resources =
    organizationId && enterpriseId
      ? [
          { label: 'Demo User', link: <Link to="/profile">個人資料與資源</Link> },
          {
            label: 'Demo Enterprise',
            link: (
              <Link
                to="/enterprises/$enterpriseId"
                params={{ enterpriseId }}
                search={{ workspace: enterpriseId }}
              >
                企業及所屬組織
              </Link>
            ),
          },
          {
            label: 'Demo Enterprise Teams',
            link: (
              <Link
                to="/enterprises/$enterpriseId"
                params={{ enterpriseId }}
                search={{ workspace: enterpriseId, section: 'teams' }}
              >
                探索企業團隊
              </Link>
            ),
          },
          {
            label: 'Demo Organization',
            link: (
              <Link
                to="/organizations/$organizationId"
                params={{ organizationId }}
                search={{ workspace: organizationId }}
              >
                組織及資源
              </Link>
            ),
          },
          {
            label: 'Demo Organization Teams',
            link: (
              <Link
                to="/organizations/$organizationId"
                params={{ organizationId }}
                search={{ workspace: organizationId, section: 'teams' }}
              >
                探索組織團隊與企業團隊連結
              </Link>
            ),
          },
          {
            label: 'Demo Repository',
            link: repositoryId ? (
              <Link
                to="/repositories/$ownerId/$repositoryId"
                params={{ ownerId: organizationId, repositoryId }}
                search={{ workspace: organizationId }}
              >
                開啟儲存庫
              </Link>
            ) : (
              <Link
                to="/repositories/$ownerId"
                params={{ ownerId: organizationId }}
                search={{ workspace: organizationId }}
              >
                組織儲存庫
              </Link>
            ),
          },
          ...(repositoryId
            ? [
                {
                  label: 'Demo LINE Group',
                  link: (
                    <Link
                      to="/repositories/$ownerId/$repositoryId/settings"
                      params={{ ownerId: organizationId, repositoryId }}
                      search={{ workspace: organizationId }}
                    >
                      檢視 LINE 群組綁定
                    </Link>
                  ),
                },
              ]
            : []),
          ...(repositoryId && appointmentId
            ? [
                {
                  label: 'Demo Appointment',
                  link: (
                    <Link
                      to="/tools/calendar"
                      search={{
                        workspace: organizationId,
                        repository: repositoryId,
                        appointment: appointmentId,
                      }}
                    >
                      開啟示範正式行程
                    </Link>
                  ),
                },
              ]
            : []),
          {
            label: 'Demo Project',
            link: projectNumber ? (
              <Link
                to="/projects/$ownerId/$projectNumber"
                params={{ ownerId: organizationId, projectNumber }}
                search={{ workspace: organizationId }}
              >
                開啟專案
              </Link>
            ) : (
              <Link
                to="/projects/$ownerId"
                params={{ ownerId: organizationId }}
                search={{ workspace: organizationId }}
              >
                組織專案
              </Link>
            ),
          },
        ]
      : []
  return <DemoPage resources={resources} />
}

export function PlaygroundJourneyRoute({
  section,
  organizationId,
  repositoryId,
  projectNumber,
  appointmentId,
}: {
  section: 'scenarios' | 'activity'
  organizationId?: string
  repositoryId?: string
  projectNumber?: string
  appointmentId?: string
}) {
  if (!organizationId || !repositoryId || !projectNumber)
    return <PlaygroundJourneyPage section={section} />

  const params = { ownerId: organizationId, repositoryId }
  const search = { workspace: organizationId }
  return (
    <PlaygroundJourneyPage
      section={section}
      repository={
        <Link to="/repositories/$ownerId/$repositoryId" params={params} search={search}>
          {section === 'scenarios' ? '開啟 Demo Repository' : '查閱 Issue 狀態'}
        </Link>
      }
      project={
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={{ ownerId: organizationId, projectNumber }}
          search={search}
        >
          {section === 'scenarios' ? '開啟 Demo Project' : '查閱專案收錄結果'}
        </Link>
      }
      appointment={
        appointmentId && (
          <Link
            to="/tools/calendar"
            search={{ ...search, repository: repositoryId, appointment: appointmentId }}
          >
            查閱示範正式行程
          </Link>
        )
      }
      attendance={
        <Link to="/repositories/$ownerId/$repositoryId/activity" params={params} search={search}>
          查閱出勤活動
        </Link>
      }
      notifications={
        <Link to="/notifications" search={search}>
          查閱通知收件匣
        </Link>
      }
    />
  )
}
