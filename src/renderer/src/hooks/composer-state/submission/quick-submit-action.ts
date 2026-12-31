import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { captureCurrentCheckout, checkoutHost } from '@/lib/workspace/creation/current-checkout'
import { translate } from '@/i18n/i18n'
import { assertLinkedWorkItemCapability } from '@/runtime/workspace-links/runtime-linked-work-item-capabilities'
import { useCallback } from 'react'
import type { TuiAgent } from '#shared/agent-launch/catalog/tui-agent'
import type { WorktreeCreationRequest } from '@/lib/workspace/creation/pending-worktree-creation'
import type { QuickSubmitOptions } from './quick-creation-request'
import { findPendingLinkedWorkItemCreationId } from '@/lib/workspace/creation/pending-worktree-creation'
import { useAppStore } from '@/store/index'
import { getWorkspaceSeedName } from '@/lib/workspace/creation/new-workspace'
import { settleComposerSubmit } from '@/lib/workspace/creation/composer-submit-cancellation'
import * as CreateError from '@/lib/workspace/creation/workspace-create-error-format'
import { toast } from 'sonner'
import { scheduleComposerCreateHandoff } from '@/lib/workspace/creation/composer-create-handoff'
import * as MemberBranches from '@/lib/workspace/creation/composer-member-base-branches-draft'

import type { ComposerGroups } from '../composer-groups'

export function useQuickSubmitAction(
  groups: Pick<
    ComposerGroups,
    | 'composerTargetStore'
    | 'runtimeTargetSelection'
    | 'sourceContextState'
    | 'workspaceIdentityState'
    | 'asyncComposerState'
    | 'derivedComposerState'
    | 'setupScript'
    | 'sparseCheckout'
    | 'githubSubmitResolution'
    | 'branchStartPointActions'
    | 'folderSubmitOrchestration'
    | 'quickCreationExecution'
  >
) {
  const { draftScopeKey, isInFront, isSubmissionCancelled, onCreated } = groups.composerTargetStore
  const {
    isProjectGroupTarget,
    repoId,
    selectedRepo,
    selectedEphemeralVmRecipeId,
    selectedRepoExecutionHostId,
    selectedRepoRequiresConnection,
    selectedTargetNeedsVisibleHost,
    selectedWorkspaceTarget
  } = groups.runtimeTargetSelection
  const { name, linkedWorkItem, taskSourceContext } = groups.sourceContextState
  const {
    launchLocation,
    baseBranch,
    branchNameOverride,
    linkedGitLabMR,
    linkedPR,
    sourceIntentBlocksCreate
  } = groups.workspaceIdentityState
  const { setCreateError, setCreating, stopForSetupChoice } = groups.asyncComposerState
  const { effectiveLinkedPR, fallbackCreatureName, parsedLinkedIssueNumber } =
    groups.derivedComposerState
  const { decision: setupDecision, needsChoice } = groups.setupScript
  const { error: sparseError } = groups.sparseCheckout
  const { resolvePendingSmartGitHubSubmit } = groups.githubSubmitResolution
  const { showProjectRequiredError } = groups.branchStartPointActions
  const { submitFolderTarget } = groups.folderSubmitOrchestration
  const { executeQuickCreation } = groups.quickCreationExecution

  const submitQuick = useCallback(
    async (requestedAgent: TuiAgent | null, options: QuickSubmitOptions): Promise<void> => {
      if (isProjectGroupTarget) {
        await submitFolderTarget(requestedAgent, options)
        return
      }

      const currentCheckout =
        launchLocation === 'current-checkout' &&
        !effectiveLinkedPR &&
        !linkedGitLabMR &&
        !baseBranch &&
        !branchNameOverride &&
        !selectedEphemeralVmRecipeId
      const hostId = checkoutHost(selectedRepo, selectedRepoExecutionHostId)
      const capturedLocation: WorktreeCreationRequest['launchLocation'] = currentCheckout
        ? captureCurrentCheckout(
            selectWorktreesByRepo(useAppStore.getState())[repoId] ?? [],
            selectedRepo,
            hostId
          )
        : { kind: 'new-worktree' }
      if (!capturedLocation) {
        toast.error(
          translate(
            'workspace.currentCheckoutUnavailable',
            'Current checkout is unavailable. Reconnect the project and refresh its workspaces.'
          )
        )
        return
      }

      const workspaceNameSeed = getWorkspaceSeedName({
        explicitName: name,
        linkedIssueNumber: parsedLinkedIssueNumber,
        linkedPR,
        linkedGitLabMR,
        fallbackName: fallbackCreatureName
      })

      if (!repoId || !selectedRepo) {
        showProjectRequiredError()
        return
      }

      if (
        !workspaceNameSeed ||
        sourceIntentBlocksCreate ||
        selectedRepoRequiresConnection ||
        selectedTargetNeedsVisibleHost ||
        (!currentCheckout && sparseError !== null)
      ) {
        return
      }

      const workspaceRunContext: WorktreeCreationRequest['workspaceRunContext'] =
        selectedWorkspaceTarget.status === 'ready'
          ? {
              kind: 'workspace-run',
              projectId: selectedWorkspaceTarget.target.projectId,
              hostId: selectedWorkspaceTarget.target.hostId,
              projectHostSetupId: selectedWorkspaceTarget.target.projectHostSetupId,
              repoId: selectedWorkspaceTarget.target.repoId,
              path: selectedWorkspaceTarget.target.repo.path
            }
          : null

      const liveStore = useAppStore.getState()

      const pendingCreationId = findPendingLinkedWorkItemCreationId(
        liveStore.pendingWorktreeCreations,
        {
          repoId,
          launchLocation: capturedLocation,
          ...(parsedLinkedIssueNumber != null ? { linkedIssue: parsedLinkedIssueNumber } : {}),
          ...(effectiveLinkedPR != null ? { linkedPR: effectiveLinkedPR } : {}),
          workspaceRunContext
        }
      )

      if (pendingCreationId) {
        if (isInFront?.() !== false) {
          liveStore.updatePendingWorktreeCreation(pendingCreationId, { loaderVisible: true })
          liveStore.setActivePendingWorktreeCreation(pendingCreationId)
          liveStore.setActiveView('terminal')
          liveStore.setSidebarOpen(true)
        }
        onCreated?.('elsewhere')
        return
      }

      if (needsChoice) {
        // The Run/Skip choice lives in Advanced; reveal it rather than refuse silently.
        stopForSetupChoice()
        return
      }

      try {
        await assertLinkedWorkItemCapability(hostId, {
          linkedWorkItem,
          linkedTaskSourceContext: taskSourceContext
        })
      } catch (error) {
        setCreateError(CreateError.formatWorkspaceCreateError(error))
        return
      }
      if (isSubmissionCancelled()) {
        return
      }
      setCreateError(null)

      // Snapshot per-member base-branch overrides synchronously before scheduling the 1.5s handoff,
      // which can close & unmount the composer while resolvePendingSmartGitHubSubmit() is still in flight.
      const activeProjectId =
        MemberBranches.composerMemberBaseBranchProjectId(
          workspaceRunContext?.projectId,
          selectedWorkspaceTarget
        ) ??
        useAppStore.getState().projectHostSetups.find((entry) => entry.repoId === repoId)
          ?.projectId ??
        null
      const memberDraft = MemberBranches.getComposerMemberDraft(draftScopeKey, activeProjectId)

      setCreating(true)
      const startPageDraft = options.startPageDraft
      const handoff = scheduleComposerCreateHandoff({
        stagingRequest: {
          repoId,
          launchLocation: capturedLocation,
          workspaceRunContext,
          name: workspaceNameSeed,
          nameWasGenerated: !name.trim() && workspaceNameSeed === fallbackCreatureName,
          ...(parsedLinkedIssueNumber != null ? { linkedIssue: parsedLinkedIssueNumber } : {}),
          ...(effectiveLinkedPR != null ? { linkedPR: effectiveLinkedPR } : {}),
          setupDecision: setupDecision ?? 'inherit',
          agent: requestedAgent,
          showChatWhilePreparing: options.launchChoice?.route === 'structured-native-chat',
          pendingFirstAgentMessageRename: false,
          note: '',
          startupPlan: null,
          quickPrompt: '',
          quickTelemetry: null,
          ...(startPageDraft ? { startPageDraft } : {})
        },
        // Why: closing (even under "Create more") keeps a later dismiss from cancelling this submit.
        onHandOff: () => onCreated?.('creating'),
        isCancelled: isSubmissionCancelled,
        isInFront,
        reopenComposer: () => {
          if (!options.onReopen?.()) {
            options.openForm()
          }
        }
      })
      try {
        const smartGitHubSettlement = await settleComposerSubmit(
          resolvePendingSmartGitHubSubmit(),
          isSubmissionCancelled
        )
        if (smartGitHubSettlement.status === 'cancelled') {
          return
        }
        await executeQuickCreation(
          smartGitHubSettlement.value,
          requestedAgent,
          workspaceNameSeed,
          workspaceRunContext,
          repoId,
          options,
          startPageDraft
            ? {
                ...handoff,
                start: (request) => handoff.start({ ...request, startPageDraft })
              }
            : handoff,
          memberDraft,
          {
            activeWorkspaceKey: liveStore.activeWorkspaceKey,
            activeWorkspaceExecutionHostId: liveStore.activeWorkspaceExecutionHostId
          },
          capturedLocation
        )
      } catch (error) {
        if (isSubmissionCancelled()) {
          return
        }
        const formattedError = CreateError.formatWorkspaceCreateError(error)
        if (handoff.fail(CreateError.getWorkspaceCreateErrorToastMessage(formattedError))) {
          return
        }
        setCreateError(formattedError)
        toast.error(CreateError.getWorkspaceCreateErrorToastMessage(formattedError))
      } finally {
        handoff.dispose()
        setCreating(false)
      }
    },
    [
      draftScopeKey,
      launchLocation,
      baseBranch,
      branchNameOverride,
      selectedEphemeralVmRecipeId,
      selectedRepoExecutionHostId,
      linkedWorkItem,
      taskSourceContext,
      effectiveLinkedPR,
      executeQuickCreation,
      fallbackCreatureName,
      isInFront,
      isProjectGroupTarget,
      isSubmissionCancelled,
      linkedGitLabMR,
      linkedPR,
      name,
      onCreated,
      parsedLinkedIssueNumber,
      repoId,
      needsChoice,
      resolvePendingSmartGitHubSubmit,
      selectedRepo,
      selectedRepoRequiresConnection,
      selectedTargetNeedsVisibleHost,
      selectedWorkspaceTarget,
      stopForSetupChoice,
      setCreateError,
      setCreating,
      setupDecision,
      showProjectRequiredError,
      sourceIntentBlocksCreate,
      sparseError,
      submitFolderTarget
    ]
  )

  return { submitQuick }
}
