import { useState } from 'react'
import { AlignLeft, Layers, Menu, SlidersHorizontal, SquareMenu } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useElementSize } from '@/hooks/use-element-size'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { CommandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'

export type InboxFilter = 'all' | 'attention' | 'running' | 'waiting' | 'done'
type InboxDetail = CommandCenterPresentation['triageInboxDetail']

type InboxControls = {
  groupByProject: boolean
  onGroupChange: (groupByProject: boolean) => void
  detail: InboxDetail
  onDetailChange: (detail: InboxDetail) => void
}

const filterDotColors = {
  attention: 'text-status-warning',
  running: 'text-unread',
  waiting: 'text-muted-foreground',
  done: 'text-status-success'
} as const

function InboxGroupToggle({
  groupByProject,
  onGroupChange
}: Pick<InboxControls, 'groupByProject' | 'onGroupChange'>) {
  const t = useTranslate()
  const label = t('commandCenter.group', 'Group by project')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle
          variant="segmented"
          size="icon-toolbar-compact"
          className="h-6.5 w-7"
          pressed={groupByProject}
          onPressedChange={onGroupChange}
          aria-label={label}
        >
          <Layers className="size-4" aria-hidden />
        </Toggle>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

function InboxDetailToggle({
  detail,
  onDetailChange
}: Pick<InboxControls, 'detail' | 'onDetailChange'>) {
  const t = useTranslate()
  const options = [
    { value: 'compact', label: t('commandCenter.detailCompact', 'Compact'), icon: Menu },
    { value: 'standard', label: t('commandCenter.detailStandard', 'Standard'), icon: AlignLeft },
    { value: 'detailed', label: t('commandCenter.detailDetailed', 'Detailed'), icon: SquareMenu }
  ] as const
  return (
    <ToggleGroup
      type="single"
      value={detail}
      onValueChange={(value) => {
        if (value === 'compact' || value === 'standard' || value === 'detailed') {
          onDetailChange(value)
        }
      }}
      variant="segmented"
      size="xs"
      spacing={0.25}
      className="shrink-0"
      aria-label={t('commandCenter.rowDetail', 'Row detail')}
    >
      {options.map(({ value, label, icon: Icon }) => (
        <Tooltip key={value}>
          <TooltipTrigger asChild>
            <ToggleGroupItem
              value={value}
              aria-label={label}
              className="h-6.5 w-7"
              onPointerDownCapture={(event) => {
                if (event.button === 0 && value !== detail) {
                  onDetailChange(value)
                }
              }}
            >
              <Icon className="size-4" aria-hidden />
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={4}>
            {label}
          </TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  )
}

export function CommandCenterInboxToolbar({
  filter,
  counts,
  onFilterChange,
  ...controls
}: InboxControls & {
  filter: InboxFilter
  counts: Record<InboxFilter, number>
  onFilterChange: (filter: InboxFilter) => void
}) {
  const t = useTranslate()
  const { ref, size } = useElementSize<HTMLDivElement>()
  const [optionsOpen, setOptionsOpen] = useState(false)
  const narrow = (size?.width ?? 0) < 420
  const filters: [InboxFilter, string][] = [
    ['all', t('commandCenter.all', 'All')],
    ['attention', t('commandCenter.needsYou', 'Needs you')],
    ['running', t('commandCenter.running', 'Running')],
    ['waiting', t('commandCenter.waiting', 'Waiting')],
    ['done', t('commandCenter.done', 'Done')]
  ]
  const label = t('commandCenter.viewOptions', 'View options')
  return (
    <div
      ref={ref}
      className="flex min-h-10 min-w-0 items-start gap-2 border-b border-border px-1.5 py-1 @min-[420px]/inbox:items-center"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5">
        {filters.map(([key, name]) => {
          const count = counts[key]
          const active = filter === key
          const attention = key === 'attention' && count > 0
          const wordVisible =
            (size?.width ?? 0) >= 580 || ((active || key === 'all') && (size?.width ?? 0) >= 120)
          return (
            <Tooltip key={key} open={wordVisible ? false : undefined}>
              <TooltipTrigger asChild>
                <Button
                  variant="muted-field-icon"
                  size="xs"
                  aria-pressed={active}
                  aria-label={`${name}, ${count}`}
                  className="h-7 shrink-0"

                  onClick={() => onFilterChange(key)}
                >
                  {key !== 'all' && (
                    <span
                      aria-hidden
                      className={cn(
                        'size-1.75 shrink-0 rounded-full border border-current',
                        count === 0 ? 'text-muted-foreground' : filterDotColors[key],
                        count > 0 && key !== 'waiting' && 'bg-current'
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      'hidden @min-[580px]/inbox:inline',
                      (active || key === 'all') && '@min-[120px]/inbox:inline'
                    )}
                  >
                    {name}
                  </span>
                  <Badge
                    variant={attention ? 'attentionCount' : 'count'}
                    className={attention ? 'h-4 min-w-4' : undefined}
                  >
                    {count}
                  </Badge>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={4}>
                {name}
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
      <div className="hidden shrink-0 items-center gap-1.5 @min-[420px]/inbox:flex">
        <InboxGroupToggle {...controls} />
        <InboxDetailToggle {...controls} />
      </div>
      <div className="shrink-0 @min-[420px]/inbox:hidden">
        <Popover open={narrow && optionsOpen} onOpenChange={setOptionsOpen}>
          <Tooltip open={optionsOpen ? false : undefined}>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost-muted-disclosure"
                  size="icon-xs"
                  className="h-7 w-7"
                  aria-label={label}
                >
                  <SlidersHorizontal className="size-4" aria-hidden />
                </Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4}>
              {label}
            </TooltipContent>
          </Tooltip>
          <PopoverContent
            aria-label={label}
            side="bottom"
            align="end"
            sideOffset={4}
            className="flex w-52 max-w-[calc(100vw-1rem)] flex-col"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              {t('commandCenter.group', 'Group by project')}
              <InboxGroupToggle {...controls} />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              {t('commandCenter.rowDetail', 'Row detail')}
              <InboxDetailToggle {...controls} />
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}
