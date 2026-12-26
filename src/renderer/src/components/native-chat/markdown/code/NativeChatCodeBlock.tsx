import { ShellBlockWorkspace, authoredShellBlock, isShellSnippet } from './ShellBlockWorkspace'
import { RunnableShellBlock } from './RunnableShellBlock'
import { CodeBlock } from '../../beautiful-ui/CodeBlock'
// @protected-copy: preserve code controls used by approval prompts.
import React, { useContext, useEffect, useRef, useState } from 'react'
import { WrapText } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { withoutRenderedCodeNewline } from '@/lib/clipboard/clipboard-line-endings'
import { getCodeFenceLanguageLabel } from './code-fence-language-label'
import { NativeChatCopyButton } from '../../messages/actions/NativeChatCopyButton'
import { NativeChatMarkdownCodeBlockContext } from '../native-chat-markdown-code-block-context'
import { useNativeChatDisclosure } from '../../messages/disclosure/native-chat-disclosure-store'
import { NativeChatHighlightedCode } from './NativeChatHighlightedCode'
import { NativeChatHtmlPreview, NativeChatHtmlViewToggle } from './NativeChatHtmlPreview'
import { isHtmlDocumentCodeBlock } from '../../../../../../shared/markdown/html-document-fences'
import { useNativeChatFindInDrawnSource } from '../../viewport/find/NativeChatFindDrawnSource'
import {
  parseNativeChatWidget,
  NATIVE_CHAT_WIDGET_LANGUAGE
} from '../../../../../../shared/native-chat/native-chat-widgets'
import { NativeChatWidgetCard } from '../../widgets/NativeChatWidgetCard'
import { observeTranscriptVisibility } from '../../media/images/native-chat-image-visibility'

/** Code fences need their own copy target rather than the whole chat message. */
export function NativeChatCodeBlock({
  children,
  language,
  sourceLine,
  fenceClosed = false,
  plain = false,
  deferHighlight = false
}: {
  children?: React.ReactNode
  language?: string
  sourceLine?: number
  fenceClosed?: boolean
  plain?: boolean
  /** Color only once on screen (an item's clamped, unvirtualized text); chat colors at once. */
  deferHighlight?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const code = extractCodeText(children)
  const { rowKey, growing } = useContext(NativeChatMarkdownCodeBlockContext)
  // Keep wrap state in the transcript store so windowing and streaming block recuts cannot reset it; never persist it.
  const blockKey =
    rowKey === undefined || sourceLine === undefined ? undefined : `${rowKey}:${sourceLine}`
  const { open: wrapped, setOpen: setWrapped } = useNativeChatDisclosure(
    blockKey && `code-wrap:${blockKey}`,
    false
  )
  const htmlDocument = !plain && isHtmlDocumentCodeBlock(language, code)
  const { open: previewOpen, setOpen: setPreviewing } = useNativeChatDisclosure(
    blockKey && `code-preview:${blockKey}`,
    false
  )
  const previewAvailable = !growing || fenceClosed
  const previewing = htmlDocument && previewAvailable && previewOpen
  // Find counts the page's source, so a match in it shows the source under the preview.
  const foundUnderPreview = useNativeChatFindInDrawnSource(previewing ? code : null)
  const sourceHidden = previewing && !foundUnderPreview
  const content = useRef<HTMLPreElement | null>(null)
  const highlights = Boolean(language && code && !plain)
  const colored = useSeenOnScreen(content, highlights && deferHighlight && !previewing)
  const shell = useContext(ShellBlockWorkspace)
  const workspace = shell?.workspace
  const widget =
    language === NATIVE_CHAT_WIDGET_LANGUAGE && previewAvailable && !plain
      ? parseNativeChatWidget(code)
      : null
  if (widget) {
    return <NativeChatWidgetCard widget={widget} scope={rowKey} />
  }
  const actions = code ? (
    <>
      <NativeChatCodeWrapButton wrapped={wrapped} onToggle={() => setWrapped(!wrapped)} />
      <NativeChatCopyButton
        platformLineEndings
        text={withoutRenderedCodeNewline(code)}
        label={t('components.native-chat.copyCode', 'Copy code')}
      />
    </>
  ) : null

  const renderBlock = (run?: React.ReactNode, output?: React.ReactNode) => (
    <CodeBlock
      dir="ltr"
      data-native-chat-code-block={code ? '' : undefined}
      label={
        htmlDocument ? (
          <NativeChatHtmlViewToggle
            previewing={previewing}
            previewAvailable={previewAvailable}
            onChange={setPreviewing}
          />
        ) : language ? (
          getCodeFenceLanguageLabel(language)
        ) : undefined
      }
      language={language}
      actions={
        run ? (
          <>
            {run}
            {actions}
          </>
        ) : (
          actions
        )
      }
      output={output}
      code={previewing ? '' : code}
      wrapped={wrapped}
    >
      {language ? (
        <div
          className={cn(
            // Not the message's words, so a copied or quoted selection leaves them out.
            'flex select-none items-center justify-between gap-2 px-3',
            htmlDocument ? 'h-8.5' : 'h-7.5'
          )}
        >
          {htmlDocument ? (
            <NativeChatHtmlViewToggle
              previewing={previewing}
              previewAvailable={previewAvailable}
              onChange={setPreviewing}
            />
          ) : (
            <span
              data-code-language={language}
              // Chrome, not the message's words: Find counts what the message says.
              data-native-chat-find-skip
              className="min-w-0 truncate font-sans text-xs text-chat-foreground-faint"
            >
              {getCodeFenceLanguageLabel(language)}
            </span>
          )}
          {code ? <div className="flex shrink-0 items-center gap-0.5">{actions}</div> : null}
        </div>
      ) : null}
      {previewing ? <NativeChatHtmlPreview code={code} /> : null}
      <pre
        ref={content}
        data-native-chat-code-content
        hidden={sourceHidden}
        className={cn(
          'scrollbar-sleek m-0 max-w-full font-mono text-chat-code leading-[1.625] text-chat-code-foreground',
          // Long inline code stalls Chromium layout. min-content preserves the padding after wide lines.
          code.length >= 10_000 &&
            React.isValidElement(children) &&
            '[&>code]:block [&>code]:min-w-min',
          wrapped ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : 'overflow-x-auto',
          // Margin, not padding: overflowing text scrolls under padding, so only a margin keeps it out from under the actions.
          htmlDocument
            ? cn(
                'px-3 pb-3',
                foundUnderPreview ? 'border-t border-chat-code-border pt-3' : 'pt-0.5'
              )
            : language
              ? 'px-3 pt-0.5 pb-3'
              : 'mr-17 p-3 pr-1.5'
        )}
      >
        {highlights && language ? (
          <code>
            {colored && !sourceHidden ? (
              <NativeChatHighlightedCode
                code={code}
                language={language}
                streaming={growing && !fenceClosed}
              />
            ) : (
              code
            )}
          </code>
        ) : (
          children
        )}
      </pre>
    </CodeBlock>
  )
  if (
    workspace?.worktreeId &&
    workspace.worktreePath &&
    blockKey &&
    !growing &&
    !plain &&
    isShellSnippet(code, language) &&
    sourceLine !== undefined &&
    shell &&
    authoredShellBlock(shell.source, sourceLine, code)
  ) {
    return (
      <RunnableShellBlock
        key={blockKey}
        workspace={workspace}
        blockKey={blockKey}
        code={code}
        language={language}
      >
        {renderBlock}
      </RunnableShellBlock>
    )
  }
  return renderBlock()
}

/** Tokens are a DOM node each: a deferred block off screen (or cut by a clamp) stays plain until
 *  first seen, then stays colored. */
function useSeenOnScreen(node: React.RefObject<HTMLElement | null>, waits: boolean): boolean {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const element = node.current
    if (!waits || seen || !element) {
      return
    }
    return observeTranscriptVisibility(element, (visible) => {
      if (visible) {
        setSeen(true)
      }
    })
  }, [node, waits, seen])
  return seen || !waits
}

function NativeChatCodeWrapButton({
  wrapped,
  onToggle
}: {
  wrapped: boolean
  onToggle: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const label = wrapped
    ? t('components.native-chat.disableLineWrap', 'Disable line wrap')
    : t('components.native-chat.wrapLines', 'Wrap lines')
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-pressed={wrapped}
      title={label}
      className="flex size-6 shrink-0 items-center justify-center rounded-md text-chat-foreground-faint transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground"
    >
      <WrapText className="size-3.5" />
    </button>
  )
}

/** For an item's text: unvirtualized and clamped, so only blocks on screen pay for their tokens. */
export function NativeChatDeferredCodeBlock(props: {
  children?: React.ReactNode
  language?: string
  sourceLine?: number
}): React.JSX.Element {
  return <NativeChatCodeBlock {...props} deferHighlight />
}

/** For dimmed rows: their code keeps the row's faint color, so it is not tokenized at all. */
export function NativeChatPlainCodeBlock(props: {
  children?: React.ReactNode
  language?: string
  sourceLine?: number
}): React.JSX.Element {
  return <NativeChatCodeBlock {...props} plain />
}

function extractCodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }
  if (Array.isArray(node)) {
    return node.map(extractCodeText).join('')
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractCodeText(node.props.children)
  }
  return ''
}
