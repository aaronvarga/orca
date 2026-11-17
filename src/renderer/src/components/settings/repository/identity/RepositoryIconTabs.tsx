import { Suspense, useState } from 'react'
import { Github, Image, Link2 } from 'lucide-react'
import type { RepoIcon } from '../../../../../../shared/repository/appearance/repo-icon'
import { Button } from '../../../ui/button'
import { Input } from '../../../ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../ui/tooltip'
import { getRepoLucideIconOptions } from '../../../repo/repo-icon'
import { useFieldError } from '@/components/ui/field-error'
import { RepositorySymbolPicker } from './RepositorySymbolPicker'
import { useTranslate } from '@/i18n/use-translate'
import { lazyWithRetry } from '@/app-shell/startup/lazy-with-retry'
import { useRepositoryIconImagePicks } from './use-repository-icon-image-picks'

const RepositoryIconEmojiPicker = lazyWithRetry(
  () =>
    import('./RepositoryIconEmojiPicker').then((module) => ({
      default: module.RepositoryIconEmojiPicker
    })),
  { reloadKey: 'repo-icon-emoji-picker' }
)

type RepositoryIconTabsProps = {
  initialTab: 'letters' | 'avatar' | 'icon' | 'emoji'
  /** The monogram editor, shared with the sidebar project card. */
  lettersPanel: React.ReactNode
  selectedLucideName: string | null
  selectedEmoji: string
  selectedSymbolName?: string | null
  loadingGitHub: boolean
  onSetIcon: (repoIcon: RepoIcon | null) => void
  onUseGitHubAvatar?: () => void
}

export function RepositoryIconTabs({
  initialTab,
  lettersPanel,
  selectedLucideName,
  selectedEmoji,
  selectedSymbolName,
  loadingGitHub,
  onSetIcon,
  onUseGitHubAvatar
}: RepositoryIconTabsProps): React.JSX.Element {
  const t = useTranslate()
  const [symbolPickerOpen, setSymbolPickerOpen] = useState(false)
  const [website, setWebsite] = useState('')
  const [invalidWebsite, setInvalidWebsite] = useState(false)
  const websiteField = useFieldError(
    invalidWebsite &&
      t('auto.components.settings.RepositoryIconPicker.acf31559a0', 'Enter a valid website URL.')
  )

  const { uploadImage: handleUploadImage, applyWebsiteFavicon } =
    useRepositoryIconImagePicks(onSetIcon)
  const handleUseWebsiteFavicon = (): void => {
    setInvalidWebsite(!applyWebsiteFavicon(website))
  }

  return (
    <Tabs defaultValue={initialTab} className="gap-3">
      <TabsList variant="line" className="h-8">
        <TabsTrigger value="letters" className="h-7">
          {t('auto.components.repo.ProjectPeek.styleLetters', 'Letters')}
        </TabsTrigger>
        <TabsTrigger value="avatar" className="h-7 text-xs">
          {onUseGitHubAvatar
            ? t('auto.components.settings.RepositoryIconPicker.2d8bd302fa', 'Avatar')
            : t('sidebar.folderGroupImageTab', 'Image')}
        </TabsTrigger>
        <TabsTrigger value="icon" className="h-7 text-xs">
          {t('auto.components.settings.RepositoryIconPicker.b2d7fd2116', 'Icon')}
        </TabsTrigger>
        <TabsTrigger value="emoji" className="h-7 text-xs">
          {t('auto.components.settings.RepositoryIconPicker.c490787d24', 'Emoji')}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="letters">{lettersPanel}</TabsContent>

      <TabsContent value="avatar" className="space-y-3">
        {onUseGitHubAvatar ? (
          <>
            <Button
              type="button"
              variant="default"
              className="w-full gap-2"
              disabled={loadingGitHub}
              onClick={() => void onUseGitHubAvatar()}
            >
              <Github className="size-3.5" />
              {t('auto.components.settings.RepositoryIconPicker.cc76342291', 'Use GitHub avatar')}
            </Button>
            <p className="text-xs text-muted-foreground">
              {t(
                'auto.components.settings.RepositoryIconPicker.7da623abcc',
                "Used by default — GitHub always provides one, even when the owner hasn't set a custom image."
              )}
            </p>
          </>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => void handleUploadImage()}
        >
          <Image className="size-3.5" />
          {t('settings.repository.uploadIcon', 'Upload PNG or ICNS')}
        </Button>
        <div className="flex gap-2">
          <Input
            {...websiteField.props}
            value={website}
            onChange={(event) => {
              setInvalidWebsite(false)
              setWebsite(event.target.value)
            }}
            placeholder={t(
              'auto.components.settings.RepositoryIconPicker.03ca1a4e9b',
              'example.com'
            )}
            className="h-9 text-sm"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 gap-2"
            onClick={handleUseWebsiteFavicon}
          >
            <Link2 className="size-3.5" />
            {t('auto.components.settings.RepositoryIconPicker.cc1286e263', 'Favicon')}
          </Button>
        </div>
        {websiteField.hint}
        <p className="text-xs text-muted-foreground">
          {t('settings.repository.iconUploadHint', 'PNG: up to 256KB. ICNS: up to 10MB.')}
        </p>
      </TabsContent>

      <TabsContent value="icon" className="space-y-3">
        <Button variant="outline" size="sm" onClick={() => setSymbolPickerOpen(true)}>
          {t('projectSymbols.choose', 'Choose icon…')}
        </Button>
        {symbolPickerOpen ? (
          <RepositorySymbolPicker
            selectedName={selectedSymbolName ?? selectedLucideName}
            onSetIcon={onSetIcon}
            onClose={() => setSymbolPickerOpen(false)}
          />
        ) : null}
      </TabsContent>

      <TabsContent value="emoji">
        <Suspense fallback={null}>
          <RepositoryIconEmojiPicker selectedEmoji={selectedEmoji} onSetIcon={onSetIcon} />
        </Suspense>
      </TabsContent>
    </Tabs>
  )
}
