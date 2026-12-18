import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/class-names'
import type { Entry } from '../../../../shared/attention/model'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '../ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
export const attentionLaneColor = {
  'Needs attention': 'text-status-warning-foreground',
  'In progress': 'text-callout-note',
  'Waiting on author': 'text-agent-question-text',
  'Ready for re-review': 'text-callout-important',
  'Re-reviewing': 'text-callout-note',
  'Ready to approve': 'text-status-success',
  Approved: 'text-status-success',
  Waiting: 'text-callout-note',
  Snoozed: 'text-callout-important',
  Done: 'text-muted-foreground'
} satisfies Record<Entry['lane'], string>
const statusColor: Readonly<Record<string, string | undefined>> = attentionLaneColor

export function AttentionPicker<T extends string>({
  value,
  items,
  onChange,
  label,
  kind,
  allProjectsLabel,
  boundary
}: {
  value: T
  items: readonly T[]
  onChange: (value: T) => void
  label: string
  kind: 'project' | 'status'
  allProjectsLabel?: string
  boundary: HTMLElement | null
}) {
  const showLabel = (item: T) => (item === 'All projects' ? (allProjectsLabel ?? item) : item)
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="toolbar" aria-label={label} className="max-w-full min-w-0">
          <span className="truncate">{showLabel(value)}</span>
          <ChevronDown className="size-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={kind === 'status' ? 'end' : 'start'}
        collisionBoundary={boundary ?? undefined}
        density="comfortable"
        variant="panel"
        className="min-w-[min(190px,var(--radix-dropdown-menu-content-available-width))] max-w-(--radix-dropdown-menu-content-available-width)"
      >
        {items.map((item) => (
          <DropdownMenuItem
            key={item}
            aria-current={item === value ? 'true' : undefined}
            onSelect={() => {
              if (kind === 'project' || item !== value) {
                onChange(item)
              }
            }}
          >
            {kind === 'status' && (
              <span
                aria-hidden
                className={cn(
                  'size-[7px] shrink-0 rounded-full bg-current',
                  statusColor[item] ?? 'text-muted-foreground'
                )}
              />
            )}
            <span className="min-w-0 truncate">{showLabel(item)}</span>
            {item === value && (
              <Check aria-hidden className="ml-auto size-3 text-muted-foreground" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function Picker<T extends string>({
  value,
  items,
  onChange,
  label,
  compact,
  field,
  itemLabel
}: {
  value: T
  items: readonly T[]
  onChange: (value: T) => void
  label: string
  compact?: boolean
  field?: boolean
  itemLabel?: (item: T) => string
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => {
        const item = items.find((option) => option === v)
        if (item !== undefined) {
          onChange(item)
        }
      }}
    >
      <SelectTrigger
        size={compact ? 'xs' : 'sm'}
        title={label}
        aria-label={label}
        density={field ? 'compact' : undefined}
        className={cn('min-w-0', field && 'w-full')}
      >
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent position={field ? 'popper' : undefined}>
        {items.map((v) => (
          <SelectItem key={v} value={v}>
            {itemLabel?.(v) ?? v}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
