import { isTuiAgent } from '#shared/agent-launch/catalog/tui-agent-config'
import { useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { getAgentCatalog } from '@/lib/agent-catalog/agent-catalog'
import { useTranslate } from '@/i18n/use-translate'
import { useAgentDetectionTargetForWorktree } from '@/lib/agent-session/launch/inventory/useAgentDetectionTarget'
import { resolveHarnessSwitcherScope } from '../../session/options/controls/use-harness-switcher-entries'
import { structuredAgentSessionTargetForHost } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import type { TuiAgent } from '#shared/agent-launch/catalog/tui-agent'
import { useAgentMenuObservation } from '@/components/agent/launch-menu/use-new-tab-agent-menu-rows'
import { agentMenuRowSupportsChat } from '#shared/agent-launch/picker/agent-launch-picker-rows'
import {
  dismissNativeChatSplitRequest,
  launchNativeChatSplit,
  readNativeChatSplitRequest,
  subscribeNativeChatSplitRequest,
  type NativeChatSplitRequest
} from './native-chat-tab-split-actions'

export function NativeChatSplitProviderDialogHost() {
  const request = useSyncExternalStore(subscribeNativeChatSplitRequest, readNativeChatSplitRequest)
  return request ? (
    <NativeChatSplitProviderDialog
      key={`${request.worktreeId}:${request.tabId}`}
      request={request}
    />
  ) : null
}

function NativeChatSplitProviderDialog({ request }: { request: NativeChatSplitRequest }) {
  const detection = useAgentDetectionTargetForWorktree(request.worktreeId)
  const sourceTarget = structuredAgentSessionTargetForHost(request.executionHostId)
  const scope = resolveHarnessSwitcherScope(
    request.worktreeId,
    sourceTarget?.kind === 'environment' ? sourceTarget.environmentId : null,
    detection
  )
  const { model } = useAgentMenuObservation(scope.menuTarget, true, scope.detectionTarget)
  const rows =
    model.state === 'settled' && model.pickerContext?.executionHostId === request.executionHostId
      ? model.rows.filter(
          (row) => agentMenuRowSupportsChat(row) && (row.kind !== 'chat' || !row.setup)
        )
      : []
  const agents = [...new Set(rows.map((row) => row.agent).filter(isTuiAgent))]
  return (
    <NativeChatSplitProviderPicker
      agents={agents}
      loading={model.state === 'loading'}
      onPick={(agent) => launchNativeChatSplit(request, agent)}
      onClose={dismissNativeChatSplitRequest}
    />
  )
}

export function NativeChatSplitProviderPicker({
  agents,
  loading,
  onPick,
  onClose
}: {
  agents: readonly TuiAgent[]
  loading: boolean
  onPick: (agent: TuiAgent) => void
  onClose: () => void
}) {
  const t = useTranslate()
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <DialogContent size="compact">
        <DialogHeader>
          <DialogTitle>{t('chatSplits.chooseProvider', 'Choose a chat provider')}</DialogTitle>
          <DialogDescription>
            {t('chatSplits.chooseProviderDetail', 'Open a new chat in the split pane.')}
          </DialogDescription>
        </DialogHeader>
        <div className="flex max-h-72 flex-col gap-1 overflow-auto scrollbar-sleek">
          {agents.map((agent) => (
            <Button
              key={agent}
              variant="ghost"
              className="justify-start"
              onClick={() => onPick(agent)}
            >
              <AgentIcon agent={agent} size={16} />
              {getAgentCatalog().find((entry) => entry.id === agent)?.label ?? agent}
            </Button>
          ))}
          {!agents.length ? (
            <p className="text-sm text-muted-foreground">
              {loading
                ? t('components.tabGroup.splitPaneLanding.loadingChats', 'Loading chats…')
                : t(
                    'components.tabGroup.splitPaneLanding.noChats',
                    'No chat agents available on this host'
                  )}
            </p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
