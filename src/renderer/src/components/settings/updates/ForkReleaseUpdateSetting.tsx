import { useAppStoreKey } from '@/store/use-app-store-keys'
import { searchKeywords } from '../search/settings-search-keywords'
import { useState } from 'react'
import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { launchOrcaForkUpdate, orcaForkUpdatePrompt } from '@/lib/updater/launch-orca-fork-update'
import { SearchableSetting } from '../section-layout/SearchableSetting'

export function ForkReleaseUpdateSetting() {
  const t = useTranslate()
  const status = useAppStoreKey('forkReleaseStatus')
  const [launching, setLaunching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!status) {
    return null
  }
  const releaseTag = status.releaseTag
  return (
    <SearchableSetting
      id="fork-updates"
      title={t('forkUpdates.title', 'Fork updates')}
      keywords={searchKeywords(
        [
          {
            key: 'forkUpdates.check',
            fallback: 'Check upstream',
            aliases: ['upstream', 'release']
          },
          { key: 'forkUpdates.rebase', fallback: 'Rebase fork in Codex', aliases: ['rebase'] }
        ],
        t
      )}
      className="space-y-3 py-3"
    >
      <div className="space-y-1">
        <div className="text-sm font-medium">{t('forkUpdates.title', 'Fork updates')}</div>
        <p className="text-xs text-muted-foreground">
          {t(
            'forkUpdates.description',
            'Checks stablyai/orca at startup and hourly. Open Codex to rebase your local fork while preserving your changes and running sessions.'
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          {status.releaseTag
            ? t('forkUpdates.available', 'Upstream {{tag}} available · this build {{version}}', {
                tag: status.releaseTag,
                version: status.baseVersion
              })
            : status.checking
              ? t('forkUpdates.checking', 'Checking upstream…')
              : status.error
                ? t('forkUpdates.failed', 'Upstream check unavailable.')
                : t(
                    'forkUpdates.current',
                    'No newer stable upstream release · this build {{version}}',
                    { version: status.baseVersion }
                  )}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={status.checking || launching}
          onClick={() => {
            setError(null)
            void window.api.updater.checkForkRelease?.().catch((reason) => setError(String(reason)))
          }}
        >
          {status.checking
            ? t('forkUpdates.checking', 'Checking upstream…')
            : t('forkUpdates.check', 'Check upstream')}
        </Button>
        {releaseTag ? (
          <Button
            size="sm"
            disabled={launching}
            onClick={() => {
              setLaunching(true)
              setError(null)
              void launchOrcaForkUpdate(releaseTag)
                .catch((reason) =>
                  setError(reason instanceof Error ? reason.message : String(reason))
                )
                .finally(() => setLaunching(false))
            }}
          >
            {launching
              ? t('forkUpdates.opening', 'Opening Codex…')
              : t('forkUpdates.rebase', 'Rebase fork in Codex')}
          </Button>
        ) : null}
        {releaseTag ? (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              setError(null)
              try {
                await window.api.ui.writeClipboardText(orcaForkUpdatePrompt(releaseTag))
                toast.success(t('forkUpdates.copiedPrompt', 'Copied rebase prompt.'))
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : String(reason))
              }
            }}
          >
            <Copy className="size-4" />
            {t('forkUpdates.copyPrompt', 'Copy prompt')}
          </Button>
        ) : null}
      </div>
      {error || status.error ? (
        <p role="alert" className="text-xs text-destructive">
          {error ?? status.error}
        </p>
      ) : null}
    </SearchableSetting>
  )
}
