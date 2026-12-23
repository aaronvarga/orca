import { useBoundedHostRows } from '@/components/host-picker/use-bounded-host-rows'
import { HostListSearchField } from '@/components/host-picker/HostListSearchField'
import { HostListOverflowNote } from '@/components/host-picker/HostListOverflowNote'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Grid2X2, PanelsTopLeft, CircleDot } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { RepoIconGlyph } from '@/components/repo/repo-icon'
import { cn } from '@/lib/class-names'
import type { CommandCenterProjectOption } from './command-center-filter-options'
import { CommandCenterLayoutPicker } from './CommandCenterLayoutPicker'
import { useTranslate } from '@/i18n/use-translate'
import type { CommandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'

export function CommandCenterViewMenu({
  presentation,
  projectScoped,
  onChange,
  projects,
  hosts,
  hoverTrigger
}: {
  presentation: CommandCenterPresentation
  projectScoped: boolean
  onChange: (value: CommandCenterPresentation) => void
  projects: CommandCenterProjectOption[]
  hosts: [string, string][]
  hoverTrigger?: ReactNode
}) {
  const t = useTranslate()
  const hostRows = useBoundedHostRows(hosts.map(([id, label]) => ({ id, label })))
  const [open, setOpen] = useState(false)
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const keyboardOpen = useRef(false)
  const hoverAnchor = useRef<HTMLDivElement>(null)
  const cancelHover = () => clearTimeout(hoverTimer.current)
  const delayHover = (next: boolean) => {
    cancelHover()
    hoverTimer.current = setTimeout(
      () => {
        if (next) {
          keyboardOpen.current = false
        }
        setOpen(next)
      },
      next ? 250 : 200
    )
  }
  useEffect(() => () => clearTimeout(hoverTimer.current), [])
  const closeHover = () => {
    cancelHover()
    setOpen(false)
  }

  const projectTabs = !projectScoped && presentation.projectTabs
  const latestPresentation = useRef(presentation)
  useLayoutEffect(() => {
    latestPresentation.current = presentation
  }, [presentation])
  const update = (patch: Partial<CommandCenterPresentation>) => {
    const next = { ...latestPresentation.current, ...patch }
    latestPresentation.current = next
    onChange(next)
  }
  const label =
    presentation.layout === 'triage-inbox'
      ? t('commandCenter.triageInbox', 'Triage Inbox')
      : presentation.layout === 'auto-grid'
        ? t('commandCenter.autoGrid', 'Auto Grid')
        : presentation.layout === 'auto-columns'
          ? presentation.groupByProject
            ? t('commandCenter.groupedColumns', 'Auto Columns · Grouped')
            : t('commandCenter.autoColumns', 'Auto Columns')
          : `${presentation.columns} × ${presentation.rows}`
  return (
    <Popover
      modal={false}
      open={open}
      onOpenChange={(next) => {
        cancelHover()
        setOpen(next)
      }}
    >
      {hoverTrigger ? (
        <PopoverAnchor asChild>
          <div
            ref={hoverAnchor}
            className="relative"
            onPointerEnter={(event) => {
              cancelHover()
              if (!open && event.pointerType !== 'touch' && event.buttons === 0) {
                delayHover(true)
              }
            }}
            onPointerLeave={() => {
              if (!keyboardOpen.current) {
                delayHover(false)
              }
            }}
            onClick={closeHover}
            onContextMenu={closeHover}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') {
                event.preventDefault()
                cancelHover()
                keyboardOpen.current = true
                setOpen(true)
              }
            }}
          >
            {hoverTrigger}
          </div>
        </PopoverAnchor>
      ) : (
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="xs"
            aria-label={t('commandCenter.viewOptions', 'View options')}
          >
            {projectTabs ? <PanelsTopLeft className="size-4" /> : <Grid2X2 className="size-4" />}
            {label}
            <ChevronDown className="size-3.5" />
          </Button>
        </PopoverTrigger>
      )}
      <PopoverContent
        aria-label={t('commandCenter.viewOptions', 'View options')}
        tone="panel"
        scrollable
        className={cn(
          '@container/cc-options max-w-[min(calc(100vw-1rem),var(--radix-popover-content-available-width))] max-h-(--radix-popover-content-available-height)',
          projectScoped ? 'w-[290px]' : 'w-[590px]'
        )}
        align={hoverTrigger ? 'start' : 'end'}
        side={hoverTrigger ? 'right' : 'bottom'}
        onPointerEnter={hoverTrigger ? cancelHover : undefined}
        onPointerLeave={
          hoverTrigger
            ? () => {
                if (!keyboardOpen.current) {
                  delayHover(false)
                }
              }
            : undefined
        }
        onOpenAutoFocus={
          hoverTrigger
            ? (event) => {
                if (!keyboardOpen.current) {
                  event.preventDefault()
                }
              }
            : undefined
        }
        onCloseAutoFocus={
          hoverTrigger
            ? (event) => {
                event.preventDefault()
                if (keyboardOpen.current) {
                  hoverAnchor.current?.querySelector('button')?.focus()
                }
              }
            : undefined
        }
      >
        <div className={cn('grid gap-4', !projectScoped && '@min-[440px]/cc-options:grid-cols-2')}>
          <div className="min-w-0 space-y-3.5">
            <section className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('commandCenter.layout', 'Layout')}
              </h3>
              <CommandCenterLayoutPicker presentation={presentation} onChange={update} />
            </section>
            <section className="space-y-1">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('commandCenter.showOptions', 'Show')}
              </h3>
              {!projectScoped && (
                <>
                  <label className="flex min-h-7 items-center justify-between gap-2 text-sm">
                    {t('commandCenter.group', 'Group by project')}
                    <Switch
                      checked={
                        presentation.layout === 'triage-inbox'
                          ? presentation.triageInboxGroupByProject
                          : presentation.groupByProject
                      }
                      disabled={projectTabs && presentation.layout !== 'triage-inbox'}
                      onCheckedChange={(groupByProject) =>
                        update(
                          presentation.layout === 'triage-inbox'
                            ? { triageInboxGroupByProject: groupByProject }
                            : { groupByProject }
                        )
                      }
                    />
                  </label>
                  <label className="flex min-h-7 items-center justify-between gap-2 text-sm">
                    {t('commandCenter.projectTabs', 'Project tabs')}
                    <Switch
                      checked={projectTabs}
                      onCheckedChange={(projectTabs) => update({ projectTabs })}
                    />
                  </label>
                </>
              )}
              <label className="flex min-h-7 items-center justify-between gap-2 text-sm">
                {t('commandCenter.showHidden', 'Show hidden sessions')}
                <Switch
                  checked={presentation.showHidden}
                  onCheckedChange={(showHidden) => update({ showHidden })}
                />
              </label>
            </section>
          </div>
          {!projectScoped && (
            <div className="min-w-0 space-y-3.5 border-t border-border pt-3 @min-[440px]/cc-options:border-t-0 @min-[440px]/cc-options:border-l @min-[440px]/cc-options:pt-0 @min-[440px]/cc-options:pl-4">
              {!projectTabs && (
                <section className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t('commandCenter.projects', 'Projects')}
                  </h3>
                  <div
                    role="group"
                    aria-label={t('commandCenter.projectFilter', 'Project filter')}
                    className="scrollbar-sleek max-h-52 overflow-y-auto"
                  >
                    <Button
                      variant="muted-field-icon"
                      size="sm"
                      aria-pressed={presentation.project === 'all'}
                      className="w-full justify-start"
                      onClick={() => update({ project: 'all' })}
                    >
                      <CircleDot className="size-4 shrink-0 text-muted-foreground" />
                      <span className="flex-1 truncate text-left">
                        {t('commandCenter.allProjects', 'All projects')}
                      </span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {projects.reduce((sum, row) => sum + row.count, 0)}
                      </span>
                    </Button>
                    {projects
                      .filter((row) => row.id)
                      .map(({ id, label, count, icon, color }) => (
                        <Button
                          key={id}
                          variant="muted-field-icon"
                          size="sm"
                          aria-pressed={presentation.project === id}
                          title={label}
                          className="w-full justify-start"
                          onClick={() => update({ project: id })}
                        >
                          <RepoIconGlyph
                            repoIcon={icon}
                            color={color ?? undefined}
                            className="size-4.5 shrink-0"
                            iconClassName="size-4.5"
                          />
                          <span className="min-w-0 flex-1 truncate text-left">{label}</span>
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {count}
                          </span>
                        </Button>
                      ))}
                  </div>
                </section>
              )}
              <section className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t('commandCenter.hostLabel', 'Host')}
                </h3>
                {hostRows.searchable && (
                  <HostListSearchField value={hostRows.query} onChange={hostRows.setQuery} />
                )}
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label={t('commandCenter.hostFilter', 'Host filter')}
                >
                  {[
                    { id: 'all', label: t('commandCenter.allHosts', 'All hosts') },
                    ...hostRows.shown
                  ].map(({ id, label }) => (
                    <Button
                      key={id}
                      variant={presentation.host === id ? 'secondary' : 'outline'}
                      size="xs"
                      aria-pressed={presentation.host === id}
                      className="max-w-full"
                      onClick={() => update({ host: id })}
                    >
                      <span className="truncate">{label}</span>
                    </Button>
                  ))}
                </div>
                <HostListOverflowNote hiddenCount={hostRows.hiddenCount} />
              </section>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
