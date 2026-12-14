import { Suspense, useEffect, useId, useRef, type ReactNode } from 'react'
import { lazyWithRetry } from '@/app-shell/startup/lazy-with-retry'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import type { DashboardCard } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'

const AgentTerminalFrame = lazyWithRetry(() =>
  import('../terminal-preview/AgentTerminalDialog').then((module) => ({
    default: module.AgentTerminalFrame
  }))
)

export function AgentCardHoverPreview({
  card,
  open,
  onPreview,
  onClose,
  onActivate,
  onBrowserForeground,
  children
}: {
  card: DashboardCard
  open: boolean
  onPreview: (card: DashboardCard) => void
  onClose: () => void
  onActivate: (card: DashboardCard) => void
  onBrowserForeground?: () => void
  children: ReactNode
}) {
  const titleId = useId()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const interacting = useRef(false)
  const clear = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current)
      timer.current = null
    }
  }
  useEffect(() => {
    if (!open) {
      interacting.current = false
    }
    return () => {
      if (timer.current !== null) {
        clearTimeout(timer.current)
      }
    }
  }, [open])
  const preview = () => {
    clear()
    if (!open) {
      timer.current = setTimeout(() => onPreview(card), 500)
    }
  }
  const leave = () => {
    clear()
    if (!interacting.current) {
      timer.current = setTimeout(onClose, 150)
    }
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose()
        }
      }}
    >
      <PopoverAnchor asChild>
        <div
          data-dashboard-preview-anchor=""
          onPointerEnter={(event) => {
            if (event.pointerType !== 'touch') {
              preview()
            }
          }}
          onPointerLeave={leave}
          onPointerDown={clear}
          onFocusCapture={(event) => {
            if (event.target.matches(':focus-visible')) {
              preview()
            }
          }}
        >
          {children}
        </div>
      </PopoverAnchor>
      <PopoverContent
        tone="panel"
        aria-labelledby={titleId}
        side="right"
        align="start"
        sideOffset={8}
        className="flex w-[min(32rem,calc(100vw-2rem))] max-h-[calc(100vh-2rem)] flex-col"
        onPointerEnter={clear}
        onPointerLeave={leave}
        onFocusCapture={() => {
          interacting.current = true
        }}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onEscapeKeyDown={onClose}
      >
        <Suspense fallback={null}>
          <AgentTerminalFrame
            card={card}
            title={
              <h2 id={titleId} className="min-w-0 truncate text-xs font-semibold">
                {card.conversationName ?? card.worktreeName}
              </h2>
            }
            onOpenChange={(next) => {
              if (!next) {
                onClose()
              }
            }}
            onReveal={() => onActivate(card)}
            onBrowserForeground={onBrowserForeground}
            previewClassName="h-72"
          />
        </Suspense>
      </PopoverContent>
    </Popover>
  )
}
