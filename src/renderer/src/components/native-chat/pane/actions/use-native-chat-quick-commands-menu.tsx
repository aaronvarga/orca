import { getTerminalQuickCommandBody } from '../../../../../../shared/terminal/quick-commands/terminal-quick-commands'
import { useEffect, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { useTerminalQuickCommandHosts } from '@/lib/terminal/quick-commands/use-terminal-quick-command-hosts'
import { useVisibleTerminalQuickCommandHosts } from '@/lib/terminal/quick-commands/use-visible-terminal-quick-command-hosts'
import { useAppStore } from '@/store/index'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { getIndexedReposById } from '@/store/repos/repository-catalog-index'
import { getRepoIdFromWorktreeId } from '../../../../../../shared/worktree/id'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { FLOATING_TERMINAL_WORKTREE_ID } from '../../../../../../shared/workspace/identity/floating-workspace-id'
import type { TerminalQuickCommand } from '../../../../../../shared/terminal/quick-commands/terminal-quick-command-types'
import { runQuickCommand } from '@/lib/terminal/quick-commands/run-quick-command'
import {
  TerminalQuickCommandAddMenuItems,
  TerminalQuickCommandsMenuItems,
  TerminalQuickCommandsSubmenu
} from '../../../terminal-pane/quick-commands/TerminalQuickCommandsSubmenu'
import { TerminalQuickCommandEditorDialog } from '../../../terminal-pane/quick-commands/TerminalQuickCommandEditorDialog'
import { createTerminalQuickCommandDraft } from '../../../terminal-quick-commands/terminal-quick-command-dialog-draft'
import { useQuickCommandEditorPresence } from '../../../tab-bar/quick-commands/quick-command-editor-presence'

type QuickCommandEditor = { hostId: ExecutionHostId; command: TerminalQuickCommand }
type QuickCommandPane = { worktreeId: string; groupId: string; tabId?: string }
type QuickCommandMenuMode = 'submenu' | 'add-only' | 'inline'
