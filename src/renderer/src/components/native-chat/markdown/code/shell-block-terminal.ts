import { encodePowerShellCommand } from '../../../../../../shared/shell/launch/powershell-command-encoding'
import { useAppStore } from '@/store'
import { createWebRuntimeSessionTerminalOnHost } from '@/runtime/hosted-terminals/creation/web-runtime-terminal-creation'
import type { RuntimeFileOperationArgs } from '@/runtime/files/runtime-file-client-types'
import {
  resolveNativeChatImageRuntimeContext,
  selectNativeChatImageOwnerState
} from '../../media/images/native-chat-image-runtime-context'
import { quotePosixShell } from '../../../../../../shared/shell/launch/shell-argument-quoting'
import { persistAgentLaunchTabOrder } from '@/lib/agent-session/launch/pane/launch-agent-tab-order'
import { shallow } from '@/store/shallow'

export async function startShellBlockTerminal(
  workspace: RuntimeFileOperationArgs,
  tabId: string,
  code: string,
  language?: string
): Promise<string | undefined> {
  const state = useAppStore.getState()
  const current = resolveNativeChatImageRuntimeContext(
    selectNativeChatImageOwnerState(state),
    tabId
  )
  if (!current?.worktreeId || !current.worktreePath || !shallow(current, workspace)) {
    return
  }
  const { worktreeId, worktreePath: cwd, target } = current
  const shell = language?.toLowerCase()
  const script = code.replace(/\n$/, '')
  const interpreter = shell || /^#![^\n]*?\b(bash|zsh|sh|fish)\b/.exec(script)?.[1]
  let command = script
  if (interpreter && /^(bash|zsh|sh|fish)$/.test(interpreter)) {
    command = `${interpreter} -c ${quotePosixShell(script)}`
  } else if (shell && /^(powershell|pwsh|ps1|ps)$/.test(shell)) {
    const executable = shell !== 'pwsh' && /^[a-z]:[\\/]/i.test(cwd) ? 'powershell.exe' : 'pwsh'
    command = `${executable} -NoProfile -EncodedCommand ${encodePowerShellCommand(script)}`
  }
  if (target.kind === 'environment') {
    const outcome = await createWebRuntimeSessionTerminalOnHost(
      {
        environmentId: target.environmentId,
        worktreeId,
        cwd,
        command,
        activate: false,
        selectWorktree: false,
        viewMode: 'terminal'
      },
      { userAct: true }
    )
    return outcome.status === 'created' ? outcome.mirroredTabId : undefined
  }
  const tab = state.createTab(worktreeId, undefined, undefined, {
    activate: false,
    initialCwd: cwd,
    pendingStartup: { command },
    viewMode: 'terminal'
  })
  persistAgentLaunchTabOrder(worktreeId, tab.id)
  return tab.id
}
