import { useAppStoreEntry } from '@/store/use-app-store-keys'
import { lazy, Suspense, useContext, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Play, Square, SquareTerminal } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { sendRuntimePtyInput } from '@/runtime/hosted-terminals/input/runtime-terminal-input-send'
import type { RuntimeFileOperationArgs } from '@/runtime/files/runtime-file-client-types'
import {
  NativeChatViewTabContext,
  useNativeChatViewGuard
} from '../../pane/ownership/native-chat-view-memory'
import { startShellBlockTerminal } from './shell-block-terminal'

const Preview = lazy(async () => ({
  default: (await import('@/components/dashboard/terminal-preview/AgentTerminalPreview'))
    .AgentTerminalPreview
}))

type Run = { tabId: string; hidden: boolean } | 'opening' | 'failed' | null

export function RunnableShellBlock({
  workspace,
  blockKey,
  code,
  language,
  children
}: {
  workspace: RuntimeFileOperationArgs
  blockKey: string
  code: string
  language?: string
  children: (action?: ReactNode, output?: ReactNode) => React.JSX.Element
}) {
  const t = useTranslate()
  const owner = useContext(NativeChatViewTabContext)
  const [run, setRun, readRun] = useNativeChatViewGuard<Run>(`shell-block:${blockKey}`, null, 100)
  const tabId = run && typeof run === 'object' ? run.tabId : undefined
  const tabs = useAppStoreEntry('tabsByWorktree', workspace.worktreeId ?? null)
  const ptyIds = useAppStoreEntry('ptyIdsByTabId', tabId ?? null)
  const pty = ptyIds?.length === 1 && tabs?.some((tab) => tab.id === tabId) ? ptyIds[0] : undefined
  if (!owner || owner.worktreeId !== workspace.worktreeId) {
    return children()
  }
  const start = async () => {
    if (readRun() === 'opening') {
      return
    }
    setRun('opening')
    try {
      const id = await startShellBlockTerminal(workspace, owner.tabId, code, language)
      setRun(id ? { tabId: id, hidden: false } : 'failed')
    } catch {
      setRun('failed')
    }
  }
  const label = t('components.native-chat.shellRun', 'Run in a new terminal at {{path}}', {
    path: workspace.worktreePath ?? ''
  })
  const play = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          disabled={run === 'opening'}
          onClick={start}
        >
          <Play className="size-3.5 fill-current" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
  if (!run) {
    return children(play)
  }
  const waiting = t('components.native-chat.shellStarting', 'Starting terminal…')
  const collapse = typeof run === 'object' && run.hidden
  const toggle = collapse
    ? t('components.native-chat.shellExpand', 'Show terminal')
    : t('components.native-chat.shellCollapse', 'Hide terminal')
  const interrupt = t('components.native-chat.shellInterrupt', 'Interrupt command (Ctrl+C)')
  const open = t('components.native-chat.shellOpen', 'Open terminal tab')
  return children(
    play,
    <div className="border-t border-chat-code-border text-xs text-chat-foreground-faint">
      {typeof run === 'string' ? (
        <div role="status" className="px-3 py-2">
          {run === 'opening'
            ? waiting
            : t(
                'components.native-chat.shellFailed',
                'Could not attach to the terminal. Check workspace tabs before retrying.'
              )}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1 px-2 py-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-expanded={!collapse}
              aria-label={toggle}
              title={toggle}
              onClick={() => setRun({ ...run, hidden: !collapse })}
            >
              {collapse ? <ChevronDown /> : <ChevronUp />}
            </Button>
            <span
              className="min-w-0 flex-1 truncate font-mono"
              title={workspace.worktreePath ?? undefined}
            >
              {workspace.worktreePath}
            </span>
            {pty ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  title={interrupt}
                  aria-label={interrupt}
                  onClick={() => sendRuntimePtyInput(pty, '\x03', 'driving')}
                >
                  <Square />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  title={open}
                  aria-label={open}
                  onClick={() => {
                    const store = useAppStore.getState()
                    store.setActiveTab(run.tabId)
                    if (workspace.worktreeId) {
                      store.setActiveTabType('terminal', workspace.worktreeId)
                    }
                  }}
                >
                  <SquareTerminal />
                </Button>
              </>
            ) : (
              <span role="status">
                {t('components.native-chat.shellDisconnected', 'Terminal not connected')}
              </span>
            )}
          </div>
          {!collapse && pty ? (
            <Suspense fallback={<div role="status">{waiting}</div>}>
              <Preview key={pty} ptyId={pty} interactive className="h-56" />
            </Suspense>
          ) : null}
        </>
      )}
    </div>
  )
}
