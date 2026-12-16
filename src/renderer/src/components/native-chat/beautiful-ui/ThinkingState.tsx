import { useContext } from 'react'
import { ReportLabel } from '../motion/ReportLabel'
import { ReportView } from '../report-view'
import type { ReactNode } from 'react'
import { Plus, Minus, ChevronRight } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/class-names'

export function ThinkingState({
  label,
  preview,
  icon,
  open,
  onOpenChange,
  children
}: {
  label: ReactNode
  preview?: string
  icon: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}): React.JSX.Element {
  const report = useContext(ReportView)
  const Mark = open ? Minus : Plus
  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="group/reasoning flex min-h-8 w-fit max-w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm font-medium text-chat-foreground-faint transition-colors hover:bg-accent/20 hover:text-chat-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none"
        >
          {!report && icon}

          {!report && <span className="min-w-0 truncate">{label}</span>}
          {report ? (
            <>
              <span className="relative grid size-4 shrink-0 place-items-center">
                {!open && <span className="[button:hover_&]:opacity-0">{icon}</span>}
                <Mark
                  className={cn(
                    'absolute size-3.5',
                    !open && 'opacity-0 [button:hover_&]:opacity-100'
                  )}
                />
              </span>
              <span className="shrink-0">{label}</span>
              <span
                className={cn(
                  'min-w-0 truncate text-xs font-normal transition-opacity duration-200 motion-reduce:transition-none',
                  open && 'opacity-0'
                )}
              >
                {preview && <ReportLabel text={preview} ticker />}
              </span>
            </>
          ) : (
            <ChevronRight
              aria-hidden
              className={cn(
                'size-3.5 shrink-0 transition-transform motion-reduce:transition-none',
                open && 'rotate-90'
              )}
            />
          )}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent
        animation="height"
        data-report-disclosure={report || undefined}
        data-native-chat-member-detail
      >
        {report ? (
          <div data-report-indent className="ml-3 border-l border-border pl-3">
            {children}
          </div>
        ) : (
          children
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
