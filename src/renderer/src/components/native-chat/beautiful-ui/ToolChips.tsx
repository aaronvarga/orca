import { useContext } from 'react'
import { ReportView } from '../report-view'
import type { ReactNode } from 'react'
import { Plus, Minus, SquareTerminal, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { NativeChatExpandable } from '../messages/disclosure/NativeChatExpandable'

export function ToolChips({
  open,
  onOpenChange,
  live,
  summary,
  action,
  children
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  live: boolean
  summary: ReactNode
  action: ReactNode
  children: ReactNode
}): React.JSX.Element {
  const report = useContext(ReportView)
  const Mark = open ? Minus : Plus
  return (
    <div className="-my-1 min-w-0">
      <div className="flex min-w-0 items-center gap-1">
        <button
          type="button"
          aria-expanded={open}
          aria-live="polite"
          data-native-chat-tool-run-state={live ? 'live' : 'settled'}
          onClick={() => onOpenChange(!open)}
          className="group/tool-run flex min-h-6 min-w-0 max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left font-mono text-xs text-chat-foreground-faint transition-colors hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none"
        >
          {report ? (
            <span className="grid size-4 shrink-0 place-items-center" aria-hidden="true">
              {!open && (
                <SquareTerminal className="col-start-1 row-start-1 size-3.5 [button:hover_&]:opacity-0" />
              )}
              <Mark
                className={cn(
                  'col-start-1 row-start-1 size-3.5',
                  !open && 'opacity-0 [button:hover_&]:opacity-100'
                )}
              />
            </span>
          ) : (
            <ChevronRight
              aria-hidden
              className={cn(
                'size-3 shrink-0 transition-transform motion-reduce:transition-none',
                open && 'rotate-90'
              )}
            />
          )}
          {summary}
        </button>
        {action}
      </div>
      <NativeChatExpandable open={open}>
        <div className="mt-1.5 min-w-0 pl-1.5">{children}</div>
      </NativeChatExpandable>
    </div>
  )
}
