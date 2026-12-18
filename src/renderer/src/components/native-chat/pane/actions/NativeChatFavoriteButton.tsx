import { useState } from 'react'
import { Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStoreEntry, useAppStoreFields } from '@/store/use-app-store-keys'
import { workspaceOwnerKeys } from '@/lib/workspace/ownership/worktree-runtime-owner-state'
import {
  setAgentSessionFavorite,
  useAgentSessionFavorites
} from '@/components/right-sidebar/ai-vault/session-actions/agent-session-favorites'
import { useStructuredChatNaming } from '@/runtime/native-chat/naming/structured-conversation-name'
import {
  structuredAgentSessionOwnerForTab,
  structuredAgentSessionTargetForHost
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import {
  agentSessionFavorite,
  agentSessionFavoriteKey
} from '../../../../../../shared/ai-vault/contracts/agent-session-favorites'
import { isAiVaultAgent } from '../../../../../../shared/ai-vault/contracts/ai-vault-types'
import { structuredChatDisplayName } from '../../../../../../shared/agent-session/view/structured-chat-row-name'

export function NativeChatFavoriteButton({
  tabId,
  worktreeId,
  sessionId
}: {
  tabId: string
  worktreeId: string
  sessionId: string
}) {
  const t = useTranslate()
  const tab = useAppStoreEntry('unifiedTabsByWorktree', worktreeId, (tabs) =>
    tabs?.find(
      (item) =>
        item.id === tabId && item.entityId === sessionId && item.contentType === 'agent-session'
    )
  )
  const owner = useAppStoreFields(workspaceOwnerKeys, (state) =>
    tab ? structuredAgentSessionOwnerForTab(state, tab) : null
  )
  const naming = useStructuredChatNaming(owner, tab?.entityId)
  const favorites = useAgentSessionFavorites()
  const [saving, setSaving] = useState(false)

  if (
    !tab ||
    !owner ||
    !structuredAgentSessionTargetForHost(owner) ||
    !isAiVaultAgent(tab.agentSessionAgent)
  ) {
    return null
  }
  const favorite = agentSessionFavorite({
    executionHostId: owner,
    agent: tab.agentSessionAgent,
    sessionId,
    title: structuredChatDisplayName(
      tab.customLabel,
      naming.name,
      tab.label,
      naming.userNamed ? 'user' : undefined
    ),
    cwd: null,
    structuredSession: { sessionId, workspaceId: worktreeId }
  })
  const key = agentSessionFavoriteKey(favorite)
  const saved = favorites.some((entry) => agentSessionFavoriteKey(entry) === key)
  const label = saved
    ? t('aiVault.favorites.remove', 'Remove from Favorites')
    : t('aiVault.favorites.add', 'Favorite Session')

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="pane-title"
          size="icon-xs"
          aria-label={label}
          aria-pressed={saved}
          disabled={saving}
          onClick={(event) => {
            event.stopPropagation()
            setSaving(true)
            void setAgentSessionFavorite(favorite, !saved).finally(() => setSaving(false))
          }}
        >
          <Star className="size-3.5" fill={saved ? 'currentColor' : 'none'} />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={4}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
