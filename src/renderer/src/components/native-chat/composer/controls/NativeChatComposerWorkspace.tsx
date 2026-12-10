import { NativeChatMilestoneToggle } from '../../tools/tasks/NativeChatMilestoneVisibility'
import type { NativeChatMessage } from '../../../../../../shared/native-chat/native-chat-types'
import { useMemo } from 'react'
import { Check, Folder, FolderPen, GitBranch, GitFork, GitCommitHorizontal, Server } from 'lucide-react'
import { useShallow } from '@/store/shallow'
import { toast } from 'sonner'
import { useClipboardTextCopyFeedback } from '@/hooks/clipboard/use-clipboard-text-copy-feedback'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { usePublishedMachineName } from '@/components/machine-identity/use-published-machine-name'
import { useRuntimeHostStatusSelector } from '@/store/slices/runtime-status/views/use-runtime-status-view'
import { getWorktreeGitIdentityDisplay } from '../../../../../../shared/worktree/row-display/git-identity-display'
import { parseExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import {
  createNativeChatComposerWorkspaceSelector,
  type NativeChatComposerWorkspaceTarget
} from './native-chat-composer-workspace'
import { NativeChatComposerBranchPicker } from './NativeChatComposerBranchPicker'
import { NativeChatSlackMirrorItem } from '../../slack-mirror/NativeChatSlackMirrorItem'
import { NativeChatAntigravityAuthChip } from '../../antigravity-auth/NativeChatAntigravityAuthChip'

const FOOTER_TEXT = 'min-w-0 text-2xs whitespace-normal [overflow-wrap:anywhere]'

export function NativeChatComposerWorkspace({
  terminalTabId,
  structuredTransport,
  pendingCreationId,
  isWorking = false,
  messages
}: {
  terminalTabId: string
  pendingCreationId?: string
  structuredTransport?: NativeChatComposerWorkspaceTarget
  isWorking?: boolean
  messages?: readonly NativeChatMessage[]
}): React.JSX.Element {
  const t = useTranslate()
  const { worktreeId, runtimeEnvironmentId } = structuredTransport ?? {}
  const creationId = pendingCreationId ?? structuredTransport?.pendingCreationId
  const hasTransport = structuredTransport !== undefined
  const selector = useMemo(
    () =>
      createNativeChatComposerWorkspaceSelector(
        terminalTabId,
        hasTransport
          ? { worktreeId, runtimeEnvironmentId: runtimeEnvironmentId ?? null }
          : undefined,
        creationId,
        messages
      ),
    [terminalTabId, worktreeId, runtimeEnvironmentId, hasTransport, creationId, messages]
  )
  const {
    worktreeId: rowWorktreeId,
    repoId,
    hostId,
    machine,
    checkout,
    kind,
    path,
    branch,
    head,
    baseRef,
    editedCheckout
  } = useAppStore(useShallow(selector))
  const parsedHost = hostId ? parseExecutionHostId(hostId) : null
  const probedMachineName = useRuntimeHostStatusSelector(
    parsedHost?.kind === 'runtime' ? parsedHost.environmentId : null,
    (entry) => entry?.status?.machineName?.trim() || null
  )
  const displayedMachine =
    parsedHost?.kind === 'runtime' && machine === parsedHost.environmentId
      ? (probedMachineName ?? machine)
      : machine

  const identity = getWorktreeGitIdentityDisplay({ branch, head })
  const label =
    identity?.kind === 'branch'
      ? identity.branchName
      : identity
        ? t(
            'components.native-chat.composerWorkspace.detachedCommit',
            'Commit {{head}} (not a branch)',
            {
              head: identity.shortHead
            }
          )
        : undefined
  const locationKind =
    kind === 'worktree'
      ? t('components.native-chat.composerWorkspace.worktreeLabel', 'Worktree:')
      : kind === 'main'
        ? t('components.native-chat.composerWorkspace.branchLabel', 'Branch:')
        : t('components.native-chat.composerWorkspace.unknownCheckout', 'Checkout unverified')
  const base = baseRef?.replace(/^refs\/(heads|remotes)\//, '')
  const identityContent = identity && (
    <>
      {kind === 'worktree' ? (
        <GitFork className="size-3" aria-hidden />
      ) : identity.kind === 'branch' ? (
        <GitBranch className="size-3" aria-hidden />
      ) : (
        <GitCommitHorizontal className="size-3" aria-hidden />
      )}
      <span className={FOOTER_TEXT}>
        {identity.kind === 'branch' || kind === 'worktree' ? `${locationKind} ` : ''}
        <span className="font-mono">{label}</span>
        {base && (
          <>
            {' '}
            {t('components.native-chat.composerWorkspace.fromBase', '(from {{base}})', { base })}
          </>
        )}
      </span>
    </>
  )
  const identityCopyValue = identity?.kind === 'branch' ? identity.branchName : head
  const onCopyError = () => {
    toast.error(t('components.native-chat.composerWorkspace.copyFailed', 'Failed to copy'))
  }
  const identityCopy = useClipboardTextCopyFeedback(identityCopyValue ?? '', { onCopyError })
  const checkoutCopy = useClipboardTextCopyFeedback(checkout ?? '', { onCopyError })
  const copiedLabel = t('components.native-chat.copyMessage.copied', 'Copied')
  const copyIdentityButton =
    identity && label ? (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-auto min-h-5.5 min-w-0 max-w-full shrink justify-start"
            aria-label={t(
              'components.native-chat.composerWorkspace.copyIdentity',
              'Copy {{value0}}',
              { value0: label }
            )}
            onClick={() => void identityCopy.copyText()}
          >
            {identityCopy.status === 'copied' ? <Check className="size-3 text-status-success" aria-hidden /> : null}
            {identityContent}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={4}>
          {path}
          {identity.kind === 'detached' ? ` · ${identity.tooltip}` : ''}
        </TooltipContent>
      </Tooltip>
    ) : null

  return (
    <div className="@container mt-1 flex min-h-8 shrink-0 min-w-0 flex-wrap items-center gap-1.5 px-3 text-2xs text-chat-foreground-faint">
      {checkout && (!identity || kind === 'folder') && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-auto min-h-5.5 min-w-0 max-w-full shrink justify-start"
              aria-label={t(
                'components.native-chat.composerWorkspace.copyIdentity',
                'Copy {{value0}}',
                { value0: checkout }
              )}
              onClick={() => void checkoutCopy.copyText()}
            >
              {checkoutCopy.status === 'copied' ? (
                <Check className="size-3 text-status-success" aria-hidden />
              ) : (
                <Folder className="size-3" aria-hidden />
              )}
              <span className={FOOTER_TEXT}>{checkout}</span>
              <span className="shrink-0 text-2xs font-medium">
                ·{' '}
                {kind === 'folder'
                  ? t('components.native-chat.composerWorkspace.folder', 'Folder')
                  : t(
                      'components.native-chat.composerWorkspace.unknownCheckout',
                      'Checkout unverified'
                    )}
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={4}>
            {path}
          </TooltipContent>
        </Tooltip>
      )}
      <span role="status" className="sr-only">
        {checkoutCopy.status === 'copied' && copiedLabel}
      </span>
      <span role="status" className="sr-only">
        {identityCopy.status === 'copied' && copiedLabel}
      </span>
      <NativeChatSlackMirrorItem />
      {identity && (
        <div className="flex min-w-[min(100%,calc(var(--spacing)*18))] flex-1 items-center">
          {identity.kind === 'branch' &&
          rowWorktreeId &&
          repoId &&
          hostId &&
          path &&
          // Direct SSH ids aren't served by the git switch route; those keep click-to-copy.
          parseExecutionHostId(hostId)?.kind !== 'ssh' ? (
            <NativeChatComposerBranchPicker
              worktreeId={rowWorktreeId}
              worktreePath={path}
              hostId={hostId}
              repoId={repoId}
              branch={identity.branchName}
              turnActive={isWorking}
              fallback={copyIdentityButton}
            >
              {identityContent}
            </NativeChatComposerBranchPicker>
          ) : (
            copyIdentityButton
          )}
        </div>
      )}
      {!identity && kind !== 'folder' && (
        <span>
          {t('components.native-chat.composerWorkspace.branchUnavailable', 'Branch unavailable')}
        </span>
      )}
      {editedCheckout && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              aria-label={t(
                'components.native-chat.composerWorkspace.lastEdited',
                'Last edited elsewhere:'
              )}
              onClick={() => void copyValue(editedCheckout.path)}
            >
              <FolderPen className="size-3.5" aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            sideOffset={4}
            wrap="normal"
            className="max-w-[calc(100vw-1rem)] break-words"
          >
            <div>
              {t('components.native-chat.composerWorkspace.lastEdited', 'Last edited elsewhere:')}{' '}
              {editedCheckout.checkout} ·{' '}
              {editedCheckout.kind === 'worktree'
                ? t('components.native-chat.composerWorkspace.linkedWorktree', 'Linked worktree')
                : t('components.native-chat.composerWorkspace.primaryCheckout', 'Primary checkout')}
              {editedCheckout.branch && ` · ${editedCheckout.branch.replace(/^refs\/heads\//, '')}`}
            </div>
            <div className="font-mono">{editedCheckout.path}</div>
          </TooltipContent>
        </Tooltip>
      )}
      <span className="ml-auto flex min-w-0 shrink-0 items-center gap-1.5 empty:hidden">
        <NativeChatMilestoneToggle />
        <NativeChatAntigravityAuthChip textClassName={FOOTER_TEXT} />
        {hostId === 'local' ? (
          <LocalMachineName name={machine ?? ''} />
        ) : hostId ? (
          <HostLocation name={displayedMachine ?? hostId} />
        ) : null}
      </span>
    </div>
  )
}

function LocalMachineName({ name }: { name: string }): React.JSX.Element {
  const t = useTranslate()
  const published = usePublishedMachineName(name)
  return <HostLocation name={published ?? t('bots.groups.thisComputer', 'This computer')} />
}

function HostLocation({ name }: { name: string }): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={name}
          tabIndex={0}
          className="flex size-5.5 shrink-0 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Server className="size-3" aria-hidden />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {name}
      </TooltipContent>
    </Tooltip>
  )
}
