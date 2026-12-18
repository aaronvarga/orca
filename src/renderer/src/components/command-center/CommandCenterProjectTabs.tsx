import { Badge } from '@/components/ui/badge'
import {
  AgentStateDot,
  agentStateLabel,
  agentStateProgressLabel
} from '@/components/agent/status/AgentStateDot'
import { TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getTabRootStateClasses } from '@/components/tab-bar/strip/drop-indicator'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { ProjectRailStatus } from '../sidebar/project-rail-status'

type ProjectTabRow = {
  id: string
  label: string
  host: string
  count: number
  status: ProjectRailStatus
}

export function CommandCenterProjectTabs({
  projectTabRows,
  activeProjectTab
}: {
  projectTabRows: ProjectTabRow[]
  activeProjectTab: string
}) {
  const t = useTranslate()
  return (
    <div className="scrollbar-none flex h-full min-w-0 flex-1 items-center overflow-x-auto overflow-y-hidden">
      <TabsList
        aria-label={t('commandCenter.projectTabs', 'Project tabs')}
        className="h-full w-max shrink-0 justify-start gap-tab-strip-gap rounded-none bg-transparent p-0"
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
              className={cn(
                'h-pill max-w-64 flex-none px-2 text-xs font-normal',
                getTabRootStateClasses(id === activeProjectTab),
                'data-[state=active]:bg-pill-active-bg data-[state=active]:text-tab-active-foreground group-data-[variant=default]/tabs-list:data-[state=active]:shadow-none dark:data-[state=active]:border-transparent dark:data-[state=active]:bg-pill-active-bg dark:data-[state=active]:text-tab-active-foreground'
              )}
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
