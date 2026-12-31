import { agentStateLabel } from '@/lib/agent-status/presentation/agent-state-label'
import { Badge } from '@/components/ui/badge'
import { AgentStateDot, agentStateProgressLabel } from '@/components/agent/status/AgentStateDot'
import { TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTranslate } from '@/i18n/use-translate'
import type { ProjectRailStatus } from '@/lib/terminal-inventory/project-rail-status'

type ProjectTabRow = {
  id: string
  label: string
  host: string
  count: number
  status: ProjectRailStatus
}

export function CommandCenterProjectTabs({ projectTabRows }: { projectTabRows: ProjectTabRow[] }) {
  const t = useTranslate()
  return (
    <div className="scrollbar-none flex h-full min-w-0 flex-1 items-center overflow-x-auto overflow-y-hidden">
      <TabsList
        aria-label={t('commandCenter.projectTabs', 'Project tabs')}
        variant="pill"
        className="h-full w-max shrink-0 justify-start"
      >
        {projectTabRows.map(({ id, label, host, count, status }) => {
          const name = projectTabRows.some((row) => row.id !== id && row.label === label)
            ? `${label} · ${host}`
            : label
          const accessibleLabel = [
            name,
            t('commandCenter.sessions', '{{count}} sessions', {
              count,
              defaultValue_one: '{{count}} session'
            }),
            status.state &&
              agentStateProgressLabel(
                status.state,
                status.progress,
                agentStateLabel(status.state, t)
              ),
            status.unread && t('commandCenter.unreadCompletion', 'Unread completion')
          ]
            .filter(Boolean)
            .join(' · ')
          return (
            <TabsTrigger
              key={id}
              value={id}
              variant="pill"
              className="max-w-64"
              title={accessibleLabel}
              aria-label={accessibleLabel}
            >
              {status.state && (
                <span aria-hidden="true" className="inline-flex shrink-0">
                  <AgentStateDot
                    state={status.state}
                    progress={status.progress}
                    size="md"
                    title={null}
                  />
                </span>
              )}
              <span className="truncate">{name}</span>
              <Badge variant="count">{count}</Badge>
              {status.unread && (
                <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-ring" />
              )}
            </TabsTrigger>
          )
        })}
      </TabsList>
    </div>
  )
}
