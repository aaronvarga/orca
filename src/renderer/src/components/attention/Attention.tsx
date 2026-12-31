import { useAppStoreFields } from '@/store/use-app-store-keys'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { useEffect, useId, useState } from 'react'
import { Bell, ChevronRight, RefreshCw, Settings2 } from 'lucide-react'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { cn } from '@/lib/class-names'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { lanes, reasons, type Entry, type Snapshot } from '#shared/attention/model'
import {
  change,
  configure,
  current,
  attentionCatalogKeys,
  currentProject,
  markPrActivitySeen,
  showBoard,
  useAttention
} from '@/lib/attention/state'
import { AttentionPicker, attentionLaneColor, Picker } from './Picker'
import { Card } from './AttentionCard'

function AttentionLane({
  lane,
  rows,
  data,
  board,
  now,
  boundary
}: {
  lane: Entry['lane']
  rows: Entry[]
  data: Snapshot
  board: boolean
  now: number
  boundary: HTMLElement | null
}) {
  const t = useTranslate()
  const id = useId()
  const [open, setOpen] = useState(!['Approved', 'Done', 'Snoozed', 'Waiting'].includes(lane))
  const [seen, setSeen] = useState(rows.length > 0)
  if (!seen && rows.length) {
    setSeen(true)
  }
  if (!rows.length && (board ? lane === 'Waiting' || lane === 'Snoozed' : !seen)) {
    return null
  }
  const header = (
    <>
      <span aria-hidden className="size-[7px] shrink-0 rounded-full bg-current" />
      <span>{lane}</span>
      <span className="ml-auto font-medium tracking-normal text-muted-foreground tabular-nums">
        {rows.length}
      </span>
      {!board && (
        <ChevronRight
          aria-hidden
          className={cn('size-3 shrink-0 text-muted-foreground', open && 'rotate-90')}
        />
      )}
    </>
  )
  const headerClass = cn(
    'flex h-7 w-full items-center gap-2 px-1 text-left text-attention-label font-semibold tracking-[.02em] uppercase',
    attentionLaneColor[lane]
  )
  return (
    <section className={board ? 'flex min-h-0 flex-col gap-1.5' : 'space-y-1.5'}>
      {board ? (
        <h3 className={headerClass}>{header}</h3>
      ) : (
        <button
          type="button"
          className={cn(
            headerClass,
            'cursor-pointer rounded-md hover:bg-accent/40 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none'
          )}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          {header}
        </button>
      )}
      <div
        id={id}
        hidden={!board && !open}
        className={board ? 'min-h-0 overflow-y-auto scrollbar-sleek' : undefined}
      >
        {rows.length ? (
          <div className="divide-y divide-border rounded-lg border border-border bg-card text-card-foreground">
            {rows.map((e) => (
              <Card now={now} key={e.id} entry={e} data={data} board={board} boundary={boundary} />
            ))}
          </div>
        ) : !board ? (
          <p className="px-1 text-attention-label text-muted-foreground">
            {t('providerActivity.emptyLane', 'Nothing here')}
          </p>
        ) : null}
      </div>
    </section>
  )
}

export function AttentionView({
  data,
  board,
  project,
  label,
  initialProjectFilter
}: {
  data: Snapshot
  board: boolean
  project: string
  label: string
  initialProjectFilter?: string
}) {
  const t = useTranslate()
  const locale = useIntlLocale()
  const [boundary, setBoundary] = useState<HTMLDivElement | null>(null)
  const [now, setNow] = useState(Date.now)
  useEffect(
    () => installWindowVisibilityInterval({ run: () => setNow(Date.now()), intervalMs: 60000 }),
    []
  )
  const [search, setSearch] = useState('')
  const [provider, setProvider] = useState('All providers')
  const [filter, setFilter] = useState(initialProjectFilter ?? 'All projects')
  const [reason, setReason] = useState('All reasons')
  const sources = data.sources.filter((s) => board || s.project === project)
  const projects = new Map(sources.map((s) => [s.project, s.label]))
  const projectOptions = ['All projects', ...new Set(data.sources.map((s) => s.label))]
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
    <div ref={setBoundary} className="flex h-full min-h-0 flex-1 flex-col gap-4 p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        {!board && (
          <AttentionPicker
            kind="project"
            boundary={boundary}
            label={t('providerActivity.allProjects', 'All projects')}
            value="All projects"
            items={projectOptions}
            allProjectsLabel={t('providerActivity.allProjects', 'All projects')}
            onChange={(selected) => showBoard(undefined, selected)}
          />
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
            <AttentionPicker
              kind="project"
              boundary={boundary}
              label={t('providerActivity.project', 'Project')}
              value={filter}
              items={projectOptions}
              allProjectsLabel={t('providerActivity.allProjects', 'All projects')}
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
          variant="outline"
          size="icon-toolbar"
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
            size="icon-toolbar"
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
              ? `${t('providerActivity.staleSince', 'Stale since')} ${new Date(data.health[s.id].last!).toLocaleString(locale)}`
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
              : 'min-h-0 flex-1 space-y-4 scrollbar-sleek overflow-y-auto'
          }
        >
          {lanes.map((lane) => (
            <AttentionLane
              key={JSON.stringify([project, lane])}
              lane={lane}
              rows={entries.filter((e) => e.lane === lane)}
              data={data}
              board={board}
              now={now}
              boundary={boundary}
            />
          ))}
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
  const project = useAppStoreFields(attentionCatalogKeys, currentProject)
  const boardProjectFilter = useAttention((s) => s.boardProjectFilter)
  useEffect(() => {
    markPrActivitySeen(board ? undefined : project)
  }, [board, data.entries, project])
  const label = useAppStoreFields(
    attentionCatalogKeys,
    (s) =>
      s.projects?.find((p) => p.id === project)?.displayName ??
      s.repos.find((r) => r.id === s.activeRepoId)?.displayName ??
      current(s)?.displayName ??
      'this project'
  )
  return (
    <AttentionView
      data={data}
      project={project}
      board={board}
      label={label}
      initialProjectFilter={board ? boardProjectFilter : undefined}
    />
  )
}
