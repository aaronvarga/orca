import type { ReactNode } from 'react'
import { cn } from '@/lib/class-names'

export function PromptBar({
  expanded,
  launch,
  glowing,
  joined,
  children
}: {
  expanded: boolean
  launch: boolean
  glowing?: boolean
  joined?: boolean
  children: ReactNode
}): React.JSX.Element {
  return (
    <div
      data-expanded={expanded}
      data-native-chat-dock-pinned={launch ? undefined : ''}
      className={cn(
        'group/composer relative isolate flex flex-col overflow-hidden border border-chat-composer-border bg-chat-composer-surface shadow-xs [contain:paint]',
        glowing && 'native-chat-composer-glow',
        expanded ? 'gap-2.5 rounded-3xl p-3.5' : 'gap-1.5 rounded-xl p-1.5',
        joined && 'rounded-t-none',
        launch
          ? 'border-foreground/10 bg-background dark:bg-foreground/[0.04]'
          : 'native-chat-composer-card'
      )}
    >
      {children}
    </div>
  )
}
