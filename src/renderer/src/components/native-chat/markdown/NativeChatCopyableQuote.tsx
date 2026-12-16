import { useRef, type ReactNode } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { NativeChatCopyButton } from '../messages/actions/NativeChatCopyButton'

export function NativeChatCopyableQuote({ children }: { children: ReactNode }): React.JSX.Element {
  const t = useTranslate()
  const quote = useRef<HTMLDivElement>(null)
  return (
    <div className="relative pe-7">
      <div ref={quote}>{children}</div>
      <NativeChatCopyButton
        className="absolute end-0 top-0"
        text={() => quote.current?.innerText.trim() || undefined}
        label={t('components.native-chat.copyQuote', 'Copy quote')}
      />
    </div>
  )
}
