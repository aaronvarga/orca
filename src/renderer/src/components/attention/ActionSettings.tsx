import { useTranslate } from '@/i18n/use-translate'
import { structuredAgentLabel } from '@/lib/agent-session/launch/structured-agent-session-launch-label'
import { reasons, operations, type Recipe } from '../../../../shared/attention/model'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Switch } from '../ui/switch'
import { Textarea } from '../ui/textarea'
import { Picker } from './Picker'
import { nativeChatPermissionModeLabel } from '../native-chat/session/options/controls/native-chat-permission-mode-labels'
import {
  reviewPermissionMode,
  supportedReviewPermissionModes
} from '../../../../shared/attention/review-permissions'

export const actionAgents = (agent: Recipe['agent']) => [
  ...new Set(['codex', 'claude', 'gemini', agent] as const)
]

export function ActionSettings({
  recipe,
  onChange,
  onSave,
  onCancel,
  reset,
  globalAction,
  reviewStep,
  projectReview,
  pending
}: {
  recipe: Recipe
  onChange: (recipe: Recipe) => void
  onSave: () => void
  onCancel: () => void
  reset?: { label: string; run: () => void }
  globalAction?: Recipe
  reviewStep: boolean
  projectReview: boolean
  pending: boolean
}) {
  const t = useTranslate()
  const startsSession = (recipe.operation ?? 'Start session') === 'Start session'
  const permissionModes =
    projectReview && startsSession ? supportedReviewPermissionModes(recipe.agent) : []
  const permission = reviewPermissionMode(recipe.agent, recipe.permissionMode)
  return (
    <fieldset disabled={pending} className="min-w-0 space-y-2.5">
      {!reviewStep && (
        <label className="block space-y-1 text-xs">
          <span>{t('providerActivity.actionName', 'Action name')}</span>
          <Input
            density="compact"
            value={recipe.label}
            onChange={(e) => onChange({ ...recipe, label: e.target.value })}
          />
        </label>
      )}
      <div className="grid gap-2.5 @min-[30rem]/attention:grid-cols-2">
        {startsSession && (
          <div className="grid min-w-0 gap-1 text-xs">
            <span>{t('providerActivity.agent', 'Agent')}</span>
            <Picker
              field
              label={t('providerActivity.agent', 'Agent')}
              value={recipe.agent}
              items={actionAgents(recipe.agent)}
              itemLabel={structuredAgentLabel}
              onChange={(agent) =>
                onChange({
                  ...recipe,
                  agent,
                  permissionMode:
                    recipe.permissionMode &&
                    supportedReviewPermissionModes(agent).includes(recipe.permissionMode)
                      ? recipe.permissionMode
                      : undefined
                })
              }
            />
          </div>
        )}
        <div className="grid min-w-0 gap-1 text-xs">
          <span>{t('providerActivity.reason', 'Reason')}</span>
          <Picker
            field
            label={t('providerActivity.reason', 'Reason')}
            items={['All', ...reasons] as const}
            value={recipe.reason}
            onChange={(reason) => onChange({ ...recipe, reason })}
          />
        </div>
      </div>
      {(!reviewStep || !startsSession) && (
        <div className="grid min-w-0 gap-1 text-xs">
          <span>{t('providerActivity.actionType', 'Action type')}</span>
          <Picker
            field
            label={t('providerActivity.actionType', 'Action type')}
            items={operations}
            value={recipe.operation ?? 'Start session'}
            onChange={(operation) => onChange({ ...recipe, operation })}
          />
        </div>
      )}
      {permissionModes.length > 0 && (
        <div className="grid gap-1 text-xs">
          <span>
            {t('providerActivity.reviewPermissions', 'Permissions for automatic reviews')}
          </span>
          <Picker
            field
            label={t('providerActivity.reviewPermissions', 'Permissions for automatic reviews')}
            value={permission}
            items={permissionModes}
            itemLabel={(mode) => nativeChatPermissionModeLabel(mode, t)}
            onChange={(permissionMode) => onChange({ ...recipe, permissionMode })}
          />
          <p className="text-muted-foreground">
            {permission === 'full-access'
              ? t(
                  'providerActivity.reviewFullAccessHelp',
                  'Automatic reviews can run commands and make edits without asking.'
                )
              : t(
                  'providerActivity.reviewPermissionsHelp',
                  'Applies to background reviews started by this project.'
                )}
          </p>
        </div>
      )}
      {startsSession && (
        <>
          <label className="block space-y-1 text-xs">
            <span>
              {t('providerActivity.promptOrSkillInvocation', 'Prompt or skill invocation')}
            </span>
            <Textarea
              variant="code"
              className="min-h-19 resize-y"
              rows={3}
              value={recipe.prompt}
              onChange={(e) => onChange({ ...recipe, prompt: e.target.value })}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            {t(
              'providerActivity.contextIsAttachedAutomaticallyUse',
              'Context is attached automatically. Use'
            )}{' '}
            {t('providerActivity.urlRepoTitleHeadBase', '{url}, {repo}, {title}, {head}, {base}')}{' '}
            {t(
              'providerActivity.inThePromptNormalAgentPermissionsApply',
              'in the prompt. Normal agent permissions apply.'
            )}
          </p>
        </>
      )}
      {globalAction && (
        <p className="text-xs break-words text-muted-foreground">
          {t('providerActivity.globalUses', 'Global uses: {{prompt}} with {{agent}}', {
            prompt:
              (globalAction.operation ?? 'Start session') === 'Start session'
                ? globalAction.prompt
                : globalAction.operation,
            agent: structuredAgentLabel(globalAction.agent)
          })}
        </p>
      )}
      <label className="flex items-center justify-between gap-2">
        {t('providerActivity.enabled', 'Enabled')}
        <Switch
          checked={!recipe.disabled}
          onCheckedChange={(enabled) => onChange({ ...recipe, disabled: !enabled })}
        />
      </label>
      <div className="flex flex-wrap items-center gap-2 border-t py-2">
        <Button variant="theme-accent" size="toolbar" onClick={onSave}>
          {t('providerActivity.saveAction', 'Save action')}
        </Button>
        <Button size="toolbar" variant="ghost" onClick={onCancel}>
          {t('providerActivity.cancel', 'Cancel')}
        </Button>
        {reset && (
          <Button className="ml-auto" size="toolbar" variant="ghost" onClick={reset.run}>
            {reset.label}
          </Button>
        )}
      </div>
    </fieldset>
  )
}
