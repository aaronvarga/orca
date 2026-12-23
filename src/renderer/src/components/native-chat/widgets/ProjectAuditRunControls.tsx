import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useAppStore } from '@/store'
import { resolveStructuredAgentSessionOwner } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { startStructuredAgentLaunch } from '@/lib/agent-session/launch/structured-agent-session-launch'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { getRepoIdFromWorktreeId } from '../../../../../shared/worktree/id'
import { toast } from 'sonner'

export function ProjectAuditRunControls({ projectId }: { projectId: string }) {
  const t = useTranslate()
  const activeWorktreeId = useAppStoreKey('activeWorktreeId')
  const storageKey = `orca:project-audit-skill:v1:${projectId}`
  const [skill, setSkill] = useState(() => {
    try {
      return localStorage.getItem(storageKey) ?? ''
    } catch {
      return ''
    }
  })
  const [agent, setAgent] = useState<'claude' | 'codex'>('claude')
  const [starting, setStarting] = useState(false)
  const launch = async () => {
    if (
      !activeWorktreeId ||
      getRepoIdFromWorktreeId(activeWorktreeId) !== projectId ||
      !skill.trim()
    ) {
      toast.error(
        t(
          'chat.widgets.selectAuditWorkspace',
          'Select a workspace in this project and enter an installed audit skill.'
        )
      )
      return
    }
    const executionHostId = resolveStructuredAgentSessionOwner(
      useAppStore.getState(),
      activeWorktreeId
    )
    if (!executionHostId) {
      toast.error(t('chat.widgets.sourceUnavailable', 'Could not open the source session.'))
      return
    }
    setStarting(true)
    try {
      try {
        localStorage.setItem(storageKey, skill.trim())
      } catch {
        // Keep manual audit launches available if preferences cannot be saved.
      }
      const result = startStructuredAgentLaunch(activeWorktreeId, agent, {
        requestId: createNonSecureContextUuid(),
        executionHostId,
        activate: true,
        prompt: `Run this installed audit skill for the current project: ${skill.trim()}. Read-only investigation only: do not change files, deploy, create external work items or remediate findings. Report supported findings using orca-widget JSON fences with kinds project-audits and project-findings, stable IDs, evidence and status. Mark unconfirmed findings needs-you; report genuine results only.`,
        promptDelivery: 'auto-submit'
      })
      await result.launchResult
      const delivery = await result.promptDeliveryResult
      if (delivery && !delivery.delivered && !delivery.failureNotified) {
        toast.error(
          t(
            'chat.widgets.auditPromptUndelivered',
            'Audit session opened; check the prompt delivery.'
          )
        )
      }
    } catch {
      toast.error(t('chat.widgets.auditLaunchFailed', 'Could not start the audit session.'))
    } finally {
      setStarting(false)
    }
  }
  return (
    <section className="space-y-2 rounded-lg border border-border bg-card p-3">
      <label className="block text-xs font-medium" htmlFor="project-audit-skill">
        {t('chat.widgets.auditSkill', 'Audit skill')}
      </label>
      <Input
        id="project-audit-skill"
        value={skill}
        onChange={(event) => setSkill(event.target.value)}
        placeholder={t('chat.widgets.auditSkillPlaceholder', 'Installed skill name')}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant={agent === 'claude' ? 'secondary' : 'ghost'}
          onClick={() => setAgent('claude')}
        >
          {t('chat.widgets.claude', 'Claude')}
        </Button>
        <Button
          size="sm"
          variant={agent === 'codex' ? 'secondary' : 'ghost'}
          onClick={() => setAgent('codex')}
        >
          {t('chat.widgets.codex', 'Codex')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="ml-auto"
          disabled={starting || !skill.trim()}
          onClick={() => void launch()}
        >
          {starting
            ? t('chat.widgets.startingAudit', 'Starting…')
            : t('chat.widgets.runAudit', 'Run audit')}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {t(
          'chat.widgets.auditMode',
          'Read-only audit. Findings require your review before remediation.'
        )}
      </p>
    </section>
  )
}
