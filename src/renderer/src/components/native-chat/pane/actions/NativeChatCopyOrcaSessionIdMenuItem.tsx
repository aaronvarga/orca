import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAgentStatusSelector } from '@/runtime/agent-status/use-agent-status'
import { chatPaneKey } from '../../../../../../shared/agent-session/view/structured-agent-session-projection'
import { toast } from 'sonner'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { beginAsyncClipboardCopy, copyClipboardText } from '@/lib/clipboard/copy-clipboard-text'
import { useTranslate } from '@/i18n/use-translate'

export type CopyOrcaIdMenuItemCopy = {
  label: string
  tooltip: string
  copied: string
  failed: string
}

// Module level: React Compiler can't lower try/catch/finally inside a component.
async function copyOrcaId(
  resolveOrcaSessionId: () => Promise<string | null>,
  copy: Pick<CopyOrcaIdMenuItemCopy, 'copied' | 'failed'> & { providerLine?: string },
  onSettled?: () => void
): Promise<void> {
  const isCurrent = beginAsyncClipboardCopy()
  try {
    const orcaSessionId = await resolveOrcaSessionId()
    if (!isCurrent()) {
      return
    }
    if (orcaSessionId) {
      await copyClipboardText({
        text: copy.providerLine ? `${copy.providerLine}\n${orcaSessionId}` : orcaSessionId,
        successMessage: copy.copied,
        failureMessage: copy.failed
      })
    } else {
      toast.error(copy.failed)
    }
  } catch {
    if (isCurrent()) {
      toast.error(copy.failed)
    }
  } finally {
    onSettled?.()
  }
}

/** Copies an Orca id the host resolves at click, `orca_session_id:<id>`; null resolves as a failure. */
export function CopyOrcaIdMenuItem({
  resolveOrcaSessionId,
  copy,
  icon,
  onSettled
}: {
  resolveOrcaSessionId: () => Promise<string | null>
  copy: CopyOrcaIdMenuItemCopy
  icon?: React.ReactNode
  onSettled?: () => void
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <DropdownMenuItem onSelect={() => void copyOrcaId(resolveOrcaSessionId, copy, onSettled)}>
          {icon}
          {copy.label}
        </DropdownMenuItem>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8} className="max-w-[220px]">
        {copy.tooltip}
      </TooltipContent>
    </Tooltip>
  )
}

/** Copies the chat's Orca session ID from the host: `orca_session_id:<root>`, which `/clear` keeps. */
export function NativeChatCopyOrcaSessionIdMenuItem({
  resolveOrcaSessionId,
  icon
}: {
  resolveOrcaSessionId: () => Promise<string | null>
  icon?: React.ReactNode
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <CopyOrcaIdMenuItem
      resolveOrcaSessionId={resolveOrcaSessionId}
      icon={icon}
      copy={{
        label: t('components.native-chat.contextMenu.copyOrcaSessionId', 'Copy Orca Session ID'),
        tooltip: t(
          'components.native-chat.contextMenu.orcaSessionIdTooltip',
          "Orca's ID for this chat, separate from the agent CLI's own session ID. Agents use it to refer to each other through Orca."
        ),
        copied: t(
          'components.native-chat.contextMenu.orcaSessionIdCopied',
          'Orca session ID copied'
        ),
        failed: t(
          'components.native-chat.contextMenu.orcaSessionIdCopyFailed',
          'Unable to copy Orca session ID'
        )
      }}
    />
  )
}

export function NativeChatCopySessionIdsButton({
  agent,
  sessionId,
  resolveOrcaSessionId
}: {
  agent: 'claude' | 'codex'
  sessionId: string
  resolveOrcaSessionId: () => Promise<string | null>
}) {
  const t = useTranslate()
  const providerId = useAgentStatusSelector(chatPaneKey(sessionId), (entry) =>
    entry?.agentType === agent ? entry.providerSession?.id : undefined
  )
  const name = agent === 'claude' ? 'Claude' : 'Codex'
  const label = t(
    'components.native-chat.contextMenu.copySessionIds',
    'Copy {{agent}} and Orca session IDs',
    { agent: name }
  )
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="pane-title"
          size="icon-xs"
          aria-label={label}
          onClick={(event) => {
            event.stopPropagation()
            if (!providerId) {
              toast.error(
                t(
                  'components.native-chat.contextMenu.providerIdUnavailable',
                  '{{agent}} session ID is not available yet',
                  { agent: name }
                )
              )
              return
            }
            void copyOrcaId(resolveOrcaSessionId, {
              providerLine: `${name} session ID: ${providerId}`,
              copied: t(
                'components.native-chat.contextMenu.sessionIdsCopied',
                'Both session IDs copied'
              ),
              failed: t(
                'components.native-chat.contextMenu.sessionIdsFailed',
                'Unable to copy session IDs'
              )
            })
          }}
        >
          <Copy className="size-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={4}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
