import { useState } from 'react'
import { NativeChatHighlightedCode } from '../../markdown/code/NativeChatHighlightedCode'
import { NativeChatCopyButton } from '../../messages/actions/NativeChatCopyButton'
import { useTranslate } from '@/i18n/use-translate'

function grammar(text: string) {
  if (text.includes('\x1b[')) {
    return 'ansi'
  }
  if (/^(?:diff --git |--- .+\n\+\+\+ |@@ -\d+)/m.test(text)) {
    return 'diff'
  }
  if (/^\s*[[{]/.test(text)) {
    try {
      JSON.parse(text)
      return 'json'
    } catch {
      return null
    }
  }
  if (/^(?:export |import |const \w+ = |function \w+\()/m.test(text)) {
    return 'typescript'
  }
  if (/^(?:def \w+\(.*\):|from \w+ import )/m.test(text)) {
    return 'python'
  }
  if (/^#!.*\b(?:bash|sh|zsh)\b/.test(text)) {
    return 'shellscript'
  }
  return null
}
function Output({ text }: { text: string }) {
  const shown = text.slice(0, 32000)
  const language = grammar(shown)
  if (!language) {
    return text
  }
  return (
    <>
      <NativeChatHighlightedCode code={shown} language={language} />
      {text.slice(shown.length)}
    </>
  )
}

export type ReportCommandInput = { command: string; language: string }
export function ReportCommand({
  command,
  language,
  output,
  raw,
  error
}: { output?: string; raw?: string; error?: boolean } & ReportCommandInput) {
  const t = useTranslate()
  const [overflow, setOverflow] = useState(false)
  function check(el: HTMLPreElement | null) {
    if (el) {
      setOverflow(el.scrollTop + el.clientHeight + 1 < el.scrollHeight)
    }
  }
  return (
    <div className="relative rounded-lg border border-chat-code-border bg-chat-code-surface">
      <div className="absolute right-1 top-1">
        <NativeChatCopyButton
          text={raw || command}
          label={
            raw
              ? t('components.native-chat.reportCopy', 'Copy output')
              : t('components.native-chat.copyCode', 'Copy code')
          }
        />
      </div>
      <pre
        data-native-chat-code-content
        ref={check}
        onScroll={(e) => check(e.currentTarget)}
        className="max-h-64 overflow-auto whitespace-pre p-3 pr-10 font-mono text-chat-code text-chat-foreground scrollbar-sleek"
      >
        <NativeChatHighlightedCode code={command} language={language} />
        {output ? (
          <span className={error ? 'text-destructive' : undefined}>
            {'\n\n'}
            <Output text={output} />
          </span>
        ) : null}
      </pre>
      {overflow && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-5 rounded-b-lg bg-gradient-to-t from-chat-code-surface to-transparent"
        />
      )}
    </div>
  )
}
