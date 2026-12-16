import { getIntlLocale } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import { useEffect, useState } from 'react'
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Columns3,
  RefreshCw,
  Settings2,
  Timer,
  MessageSquare,
  RotateCcw,
  CheckCheck,
  LoaderCircle
} from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store/index'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { lanes, reasons, type Snapshot } from '../../../../shared/attention/model'
import {
  change,
  configure,
  current,
  currentProject,
  markPrActivitySeen,
  showBoard,
  useAttention
} from './state'
import { Picker } from './Picker'

import { Card } from './AttentionCard'
const laneAppearance = {
  'Needs attention': { icon: Bell, color: 'text-status-warning-foreground' },
  'In progress': { icon: LoaderCircle, color: 'text-callout-note' },
  'Waiting on author': { icon: MessageSquare, color: 'text-agent-question-text' },
  'Ready for re-review': { icon: RotateCcw, color: 'text-callout-important' },
  'Re-reviewing': { icon: LoaderCircle, color: 'text-callout-note' },
  'Ready to approve': { icon: CheckCircle2, color: 'text-status-success' },
  Approved: { icon: CheckCheck, color: 'text-status-success' },
  Waiting: { icon: Timer, color: 'text-callout-note' },
  Snoozed: { icon: Clock3, color: 'text-callout-important' },
  Done: {
    icon: CheckCircle2,
    color: 'text-[color:color-mix(in_srgb,var(--workspace-status-done)_60%,var(--foreground))]'
  }
} satisfies Record<(typeof lanes)[number], { icon: typeof Bell; color: string }>
export function AttentionView({
  data,
  board,
  project,
  label
}: {
  data: Snapshot
  board: boolean
  project: string
  label: string
}) {
  const t = useTranslate()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  const [search, setSearch] = useState('')
  const [provider, setProvider] = useState('All providers')
  const [filter, setFilter] = useState('All projects')
  const [reason, setReason] = useState('All reasons')
  const sources = data.sources.filter((s) => board || s.project === project)
  const projects = new Map(sources.map((s) => [s.project, s.label]))
  const entries = data.entries
    .filter(
      (e) =>
        (board
          ? filter === 'All projects' || projects.get(e.project) === filter
          : e.project === project) &&
        (provider === 'All providers' || e.provider === provider) &&
        (reason === 'All reasons' || e.reasons.some((r) => r === reason)) &&
        [e.repo, e.title, e.author, projects.get(e.project)]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase())
    )
    .sort((a, b) => b.changed - a.changed)
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        {!board && (
          <Button variant="outline" size="sm" onClick={() => showBoard()}>
            <Columns3 />
            {t('providerActivity.allProjects', 'All projects')}
          </Button>
        )}
        {board && (
          <>
            <Input
              className="max-w-56"
              placeholder={t('providerActivity.searchActivity', 'Search activity')}
              aria-label={t('providerActivity.searchActivity', 'Search activity')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Picker
              label={t('providerActivity.project', 'Project')}
              value={filter}
              items={['All projects', ...new Set(projects.values())]}
              onChange={setFilter}
            />
            <Picker
              label={t('providerActivity.provider', 'Provider')}
              value={provider}
              items={['All providers', 'GitHub', 'Azure DevOps']}
              onChange={setProvider}
            />
            <Picker
              label={t('providerActivity.reason', 'Reason')}
              value={reason}
              items={['All reasons', ...reasons]}
              onChange={setReason}
            />
          </>
        )}
        <Button
          aria-label={t('providerActivity.refreshActivity', 'Refresh activity')}
          variant="ghost"
          size="sm"
          className="ml-auto"
          disabled={data.busy}
          onClick={() => change({ type: 'refresh' })}
        >
          <RefreshCw className={data.busy ? 'animate-spin' : ''} />
        </Button>
        {project && (
          <Button
            aria-label={t('providerActivity.attentionSettings', 'Attention settings')}
            variant="ghost"
            size="sm"
            onClick={() => configure({ project, label })}
          >
            <Settings2 />
          </Button>
        )}
      </div>
      {sources
        .filter((s) => s.enabled && data.health[s.id]?.error)
        .map((s) => (
          <p key={s.id} role="status" className="text-xs text-destructive">
            {s.scope} · {data.health[s.id].error} ·{' '}
            {data.health[s.id].last
              ? `${t('providerActivity.staleSince', 'Stale since')} ${new Date(data.health[s.id].last!).toLocaleString(getIntlLocale())}`
              : t('providerActivity.unavailable', 'Unavailable')}
          </p>
        ))}
      {!sources.length ? (
        <div className="m-auto space-y-3 text-center text-sm text-muted-foreground">
          <Bell className="mx-auto size-5" />
          <p>
            {t(
              'providerActivity.watchGithubAndAzureDevopsActivityFor',
              'Watch GitHub and Azure DevOps activity for'
            )}{' '}
            {label}.
          </p>
          {project && (
            <Button size="sm" onClick={() => configure({ project, label })}>
              {t('providerActivity.addSource', 'Add source')}
            </Button>
          )}
        </div>
      ) : (
        <div
          className={
            board
              ? 'grid min-h-0 flex-1 grid-flow-col auto-cols-[minmax(13rem,1fr)] gap-2 overflow-x-auto'
              : 'min-h-0 flex-1 space-y-2 scrollbar-sleek overflow-y-auto'
          }
        >
          {lanes.map((lane) => {
            const rows = entries.filter((e) => e.lane === lane)
            const { icon: Icon, color } = laneAppearance[lane]
            if (!rows.length && (!board || lane === 'Waiting' || lane === 'Snoozed')) {
              return null
            }
            const headerClass = cn(
              'flex min-h-7 items-center gap-1.5 rounded-md border border-current/20 bg-current/10 px-2 py-1 text-xs font-semibold',
              color
            )
            const header = (
              <>
                <Icon aria-hidden className="size-3.5 shrink-0" />
                <span>{lane}</span>
                <span className="ml-auto tabular-nums">{rows.length}</span>
                {!board && (
                  <ChevronRight
                    aria-hidden
                    className="size-3.5 shrink-0 group-open/attention-lane:rotate-90"
                  />
                )}
              </>
            )
            const cards = rows.map((e) => (
              <Card now={now} key={e.id} entry={e} data={data} board={board} />
            ))
            return board ? (
              <section
                key={lane}
                className="flex min-h-0 flex-col gap-1.5 rounded-lg bg-muted/40 p-2"
              >
                <h3 className={headerClass}>{header}</h3>
                <div className="min-h-0 space-y-1.5 scrollbar-sleek overflow-y-auto">{cards}</div>
              </section>
            ) : (
              <details
                key={lane}
                open={
                  lane !== 'Approved' && lane !== 'Done' && lane !== 'Snoozed' && lane !== 'Waiting'
                }
                className="group/attention-lane space-y-1.5 open:not-last:pb-1"
              >
                <summary className={cn(headerClass, 'cursor-pointer hover:bg-current/15')}>
                  {header}
                </summary>
                {cards}
              </details>
            )
          })}
          {!board && !entries.length && (
            <p className="text-center text-sm text-muted-foreground">
              {data.busy
                ? t('providerActivity.checkingSources', 'Checking sources…')
                : t('providerActivity.noActivityToShow', 'No activity to show')}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
export default function AttentionPanel({ board = false }: { board?: boolean }) {
  const data = useAttention((s) => s.data)
  const project = useAppStore(currentProject)
  useEffect(() => {
    markPrActivitySeen(board ? undefined : project)
  }, [board, data.entries, project])
  const label = useAppStore(
    (s) =>
      s.projects?.find((p) => p.id === project)?.displayName ??
      s.repos.find((r) => r.id === s.activeRepoId)?.displayName ??
      current(s)?.displayName ??
      'this project'
  )
  return <AttentionView data={data} project={project} board={board} label={label} />
}
