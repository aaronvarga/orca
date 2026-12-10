import type { ReactNode } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

export type QuickChatDock = 'floating' | 'right' | 'bottom'

export function NativeChatQuickChatLayout({
  children,
  panel,
  dock
}: {
  children: ReactNode
  panel?: ReactNode
  dock?: QuickChatDock
}) {
  const t = useTranslate()
  return (
    <div className="@container/quick-chat flex min-h-0 min-w-0 flex-1 flex-col">
      <div
        className={cn(
          'flex min-h-0 min-w-0 flex-1 flex-col',
          dock === 'right' && '@min-[900px]/quick-chat:flex-row'
        )}
      >
        <div className="@container/milestones relative flex min-h-0 min-w-0 flex-1 flex-col [container-type:size]">
          {children}
        </div>
        {panel ? (
          <aside
            aria-label={t('components.native-chat.quickChat.title', 'Quick Chat')}
            className={cn(
              'flex h-[40%] min-h-48 shrink-0 flex-col overflow-hidden border-t border-border bg-chat-pane',
              dock === 'right' &&
                '@min-[900px]/quick-chat:h-auto @min-[900px]/quick-chat:min-h-0 @min-[900px]/quick-chat:w-[clamp(18rem,32cqw,28rem)] @min-[900px]/quick-chat:border-t-0 @min-[900px]/quick-chat:border-l'
            )}
          >
            {panel}
          </aside>
        ) : null}
      </div>
    </div>
  )
}
