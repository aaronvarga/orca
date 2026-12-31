import { useLayoutEffect, useRef, type ClipboardEventHandler } from 'react'
import {
  ArrowUp,
  Loader2,
  MessagesSquare,
  PanelBottom,
  PanelRight,
  PanelsTopLeft,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { NativeChatImageAttachmentPreview } from '../attachments/chips/NativeChatImageAttachmentPreview'
import type { NativeChatComposerImageAttachment } from '../../../store/native-chat/attachments/native-chat-image-attachment'
import type { QuickChatDock } from './NativeChatQuickChatLayout'
import { NativeChatMarkdown } from '../markdown/NativeChatMarkdown'
import { useNativeChatStoreAppearanceStyle } from '../appearance/use-native-chat-store-appearance-style'
import {
  QUICK_CHAT_MAX_QUESTION,
  type QuickChatExchange
} from '#shared/native-chat/input/composer/quick-chat'

const EMPTY_IMAGES: readonly NativeChatComposerImageAttachment[] = []

export function NativeChatQuickChat({
  open,
  onOpenChange,
  exchanges,
  draft,
  onDraftChange,
  pendingQuestion,
  busy,
  error,
  onSend,
  onClear,
  onReturnFocus,
  images = EMPTY_IMAGES,
  onRemoveImage,
  onPaste,
  environmentId,
  dock = 'floating',
  onDockChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  exchanges: readonly QuickChatExchange[]
  draft: string
  onDraftChange: (draft: string) => void
  pendingQuestion: string | null
  busy: boolean
  error: string | null
  onSend: (question: string) => void
  onClear: () => void
  dock?: QuickChatDock
  onDockChange?: (dock: QuickChatDock) => void
  images?: readonly NativeChatComposerImageAttachment[]
  onRemoveImage?: (id: string) => void
  onPaste?: ClipboardEventHandler<HTMLTextAreaElement>
  environmentId?: string
  onReturnFocus?: () => void
}) {
  const t = useTranslate()
  const appearance = useNativeChatStoreAppearanceStyle()
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (open && scroller.current) {
      scroller.current.scrollTop = scroller.current.scrollHeight
    }
  }, [open, exchanges, busy])
  const canSend =
    !busy && !images.some((image) => image.pending) && (Boolean(draft.trim()) || images.length > 0)
  const send = () => {
    if (canSend) {
      onSend(draft.trim())
    }
  }
  const Title = dock === 'floating' ? DialogTitle : 'h2'
  const Header = dock === 'floating' ? DialogHeader : 'div'
  const Description = dock === 'floating' ? DialogDescription : 'p'
  const content = (
    <div
      className="native-chat-appearance flex min-h-0 flex-1 flex-col overflow-hidden"
      style={appearance}
    >
      <div className="flex items-start gap-2 border-b border-border p-3">
        <div className="min-w-0 flex-1">
          <Header>
            <Title>
              <span className="flex items-center gap-2">
                <MessagesSquare className="size-4" />
                {t('components.native-chat.quickChat.title', 'Quick Chat')}
              </span>
            </Title>
            {dock === 'floating' ? (
              <Description>
                {t(
                  'components.native-chat.quickChat.description',
                  'Uses recent chat context, project files, and pasted images. Read-only and separate from the main agent; older history may be omitted.'
                )}
              </Description>
            ) : null}
          </Header>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {onDockChange
            ? (
                [
                  [
                    'right',
                    PanelRight,
                    t('components.native-chat.quickChat.dockRight', 'Dock Quick Chat to the right')
                  ],
                  [
                    'bottom',
                    PanelBottom,
                    t(
                      'components.native-chat.quickChat.dockBottom',
                      'Dock Quick Chat to the bottom'
                    )
                  ],
                  [
                    'floating',
                    PanelsTopLeft,
                    t('components.native-chat.quickChat.float', 'Float Quick Chat')
                  ]
                ] as const
              )
                .filter(([position]) => position !== dock)
                .map(([position, Icon, label]) => (
                  <Tooltip key={position}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={label}
                        onClick={() => onDockChange(position)}
                      >
                        <Icon className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={4}>
                      {label}
                    </TooltipContent>
                  </Tooltip>
                ))
            : null}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={t('components.native-chat.quickChat.close', 'Close Quick Chat')}
                onClick={() => onOpenChange(false)}
              >
                <X className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4}>
              {t('components.native-chat.quickChat.close', 'Close Quick Chat')}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
      <div
        ref={scroller}
        role="log"
        aria-label={t('components.native-chat.quickChat.conversation', 'Quick Chat conversation')}
        className="scrollbar-sleek min-h-0 flex-1 space-y-4 overflow-y-auto p-4"
      >
        {!exchanges.length && !busy ? (
          <p className="text-sm text-chat-foreground-faint">
            {t(
              'components.native-chat.quickChat.empty',
              'Ask about this chat or your project, or paste an image. Project files can be read; files cannot be changed. Other chats are not included automatically.'
            )}
          </p>
        ) : null}
        {exchanges.map((exchange) => (
          <div key={exchange.id} className="space-y-3">
            <div className="ml-8 rounded-xl border border-chat-user-border bg-chat-user-surface px-3 py-2 whitespace-pre-wrap break-words text-sm text-chat-foreground-strong">
              {exchange.question}
              {exchange.images?.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {exchange.images.map((path) => (
                    <NativeChatImageAttachmentPreview
                      key={path}
                      attachment={{ id: path, path }}
                      hostEnvironmentId={environmentId}
                    />
                  ))}
                </div>
              ) : null}
            </div>
            <NativeChatMarkdown linkifyFilePaths={false} content={exchange.answer} />
          </div>
        ))}
        {busy ? (
          <div className="space-y-3">
            <div className="ml-8 rounded-xl border border-chat-user-border bg-chat-user-surface px-3 py-2 whitespace-pre-wrap break-words text-sm text-chat-foreground-strong">
              {pendingQuestion}
            </div>
            <div
              role="status"
              className="flex items-center gap-2 text-xs text-chat-foreground-faint"
            >
              <Loader2 className="size-3.5 animate-spin" />
              {t('components.native-chat.quickChat.thinking', 'Thinking…')}
            </div>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <form
        className="shrink-0 space-y-2 border-t border-border p-3"
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
      >
        {images.length ? (
          <div className="flex flex-wrap gap-2">
            {images.map((image) => (
              <NativeChatImageAttachmentPreview
                key={image.id}
                attachment={image}
                hostEnvironmentId={environmentId}
                onRemove={busy ? undefined : onRemoveImage}
              />
            ))}
          </div>
        ) : null}
        <Textarea
          autoFocus
          onPaste={onPaste}
          aria-label={t('components.native-chat.quickChat.question', 'Ask a side question')}
          placeholder={t('components.native-chat.quickChat.question', 'Ask a side question')}
          value={draft}
          disabled={busy}
          maxLength={QUICK_CHAT_MAX_QUESTION}
          className="min-h-16 max-h-32 resize-none"
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing &&
              event.keyCode !== 229
            ) {
              event.preventDefault()
              event.stopPropagation()
              send()
            }
          }}
        />
        <div className="flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy || (!exchanges.length && !images.length)}
            onClick={onClear}
          >
            {t('components.native-chat.quickChat.clear', 'Clear thread')}
          </Button>
          <Button
            type="submit"
            size="icon-sm"
            disabled={!canSend}
            aria-label={t('components.native-chat.quickChat.send', 'Send side question')}
          >
            <ArrowUp className="size-4" />
          </Button>
        </div>
      </form>
    </div>
  )
  return dock === 'floating' ? (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="review"
        surface="panel"
        phoneSheet
        onCloseAutoFocus={
          onReturnFocus
            ? (event) => {
                event.preventDefault()
                onReturnFocus()
              }
            : undefined
        }
      >
        {content}
      </DialogContent>
    </Dialog>
  ) : open ? (
    <section className="flex min-h-0 flex-1 flex-col">{content}</section>
  ) : null
}
