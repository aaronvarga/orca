import type { ReactNode } from 'react'
import { GitPullRequest } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { AttentionApi, Snapshot, Source } from '../../../../shared/attention/model'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Switch } from '../ui/switch'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '../ui/select'
import { Picker } from './Picker'
import { headingClass, sectionClass } from './ReviewSetup'
import type { Target } from './state'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'

export function SourceSettings({
  source,
  accounts,
  setSource,
  onSave,
  onCancel
}: {
  source: Source
  accounts: Awaited<ReturnType<AttentionApi['accounts']>>
  setSource: (source: Source) => void
  onSave: (source: Source) => void
  onCancel: () => void
}) {
  const t = useTranslate()
  return (
    <>
      <Picker
        label={t('providerActivity.provider', 'Provider')}
        items={['GitHub', 'Azure DevOps'] as const}
        value={source.provider}
        onChange={(provider) =>
          setSource({
            ...source,
            provider,
            account: accounts.find((a) => a.provider === provider)?.id ?? '',
            scope: '',
            pipeline: ''
          })
        }
      />
      <Select value={source.account} onValueChange={(account) => setSource({ ...source, account })}>
        <SelectTrigger aria-label={t('providerActivity.account', 'Account')}>
          <SelectValue placeholder={t('providerActivity.selectAccount', 'Select account')} />
        </SelectTrigger>
        <SelectContent>
          {accounts
            .filter((a) => a.provider === source.provider)
            .map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.label}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
      {!accounts.some((a) => a.provider === source.provider) && (
        <p className="text-xs text-muted-foreground">
          {source.provider === 'GitHub'
            ? t(
                'providerActivity.signInToGithubComWithGithub',
                'Sign in to github.com with GitHub CLI.'
              )
            : t(
                'providerActivity.connectAzureDevopsInTasksSettings',
                'Connect Azure DevOps in Tasks settings.'
              )}{' '}
          {t('providerActivity.reopenThisDialogToReload', 'Reopen this dialog to reload.')}
        </p>
      )}
      <label>
        {source.provider === 'GitHub'
          ? t('providerActivity.repositoryOwnerRepo', 'Repository · owner/repo')
          : t('providerActivity.projectOrProjectRepository', 'Project or Project/Repository')}
        <Input
          value={source.scope}
          onChange={(e) => setSource({ ...source, scope: e.target.value })}
        />
      </label>
      {(['prs', 'approvals', 'enabled'] as const).map((k) => (
        <label key={k} className="flex items-center justify-between">
          {
            {
              prs: 'Review requests and my PRs',
              approvals: 'Deployment and pipeline approvals',
              enabled: 'Enabled'
            }[k]
          }
          <Switch checked={source[k]} onCheckedChange={(v) => setSource({ ...source, [k]: v })} />
        </label>
      ))}
      <label>
        {t('providerActivity.watchAPipelineOptional', 'Watch a pipeline (optional)')}
        <Input
          placeholder={
            source.provider === 'GitHub'
              ? t('providerActivity.workflowFilenameOrId', 'Workflow filename or ID')
              : t('providerActivity.buildDefinitionId', 'Build definition ID')
          }
          value={source.pipeline}
          onChange={(e) => setSource({ ...source, pipeline: e.target.value })}
        />
      </label>
      {source.pipeline && (
        <>
          <Input
            aria-label={t('providerActivity.stageOrJob', 'Stage or job')}
            placeholder={t(
              'providerActivity.exactStageOrJobNameOptional',
              'Exact stage or job name (optional)'
            )}
            value={source.stage}
            onChange={(e) => setSource({ ...source, stage: e.target.value })}
          />
          <Picker
            label={t('providerActivity.result', 'Result')}
            items={['failure', 'success', 'any'] as const}
            value={source.result}
            onChange={(result) => setSource({ ...source, result })}
          />
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="toolbar"
          variant="theme-accent"
          disabled={!source.scope || !source.account}
          onClick={() => onSave(source)}
        >
          {t('providerActivity.saveAndCheckAccess', 'Save and check access')}
        </Button>
        <Button variant="ghost" size="toolbar" onClick={onCancel}>
          {t('providerActivity.cancel', 'Cancel')}
        </Button>
      </div>
    </>
  )
}

export function SourceSettingsSection({
  target,
  sources,
  accounts,
  health,
  pending,
  editSource,
  onRemove,
  sourceEditor
}: {
  target: Target
  sources: Source[]
  accounts: Awaited<ReturnType<AttentionApi['accounts']>>
  health: Snapshot['health']
  pending: boolean
  editSource: (source: Source, trigger: HTMLElement) => void
  onRemove: (source: Source) => void
  sourceEditor?: ReactNode
}) {
  const t = useTranslate()
  return (
    <section className={sectionClass}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <h2 className={headingClass}>{t('providerActivity.projectSources', 'Project sources')}</h2>
        <Button
          variant="outline"
          size="toolbar"
          disabled={pending}
          onClick={(event) =>
            editSource(
              {
                ...target,
                id: createNonSecureContextUuid(),
                provider: 'GitHub',
                account: accounts.find((a) => a.provider === 'GitHub')?.id ?? '',
                scope: '',
                prs: true,
                approvals: true,
                enabled: true,
                pipeline: '',
                stage: '',
                result: 'failure'
              },
              event.currentTarget
            )
          }
        >
          {t('providerActivity.addSource', 'Add source')}
        </Button>
      </div>
      {sources.map((source) => (
        <div
          key={source.id}
          className="flex flex-wrap items-center gap-2 border-t border-border px-3.5 py-2.5"
        >
          <GitPullRequest aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-[1_1_10rem]">
            <div className="truncate">{source.scope}</div>
            <div className="text-xs text-muted-foreground">
              {source.provider} ·{' '}
              {source.enabled
                ? (health[source.id]?.error ??
                  (health[source.id]?.last
                    ? t('providerActivity.connected', 'Connected')
                    : t('providerActivity.checking', 'Checking…')))
                : t('providerActivity.paused', 'Paused')}
            </div>
          </div>
          <Button
            variant="ghost"
            size="toolbar"
            disabled={pending}
            onClick={(event) => editSource(source, event.currentTarget)}
          >
            {t('providerActivity.edit', 'Edit')}
          </Button>
          <Button
            variant="ghost"
            size="toolbar"
            disabled={pending}
            onClick={() => onRemove(source)}
          >
            {t('providerActivity.remove', 'Remove')}
          </Button>
        </div>
      ))}
      {sourceEditor}
    </section>
  )
}
