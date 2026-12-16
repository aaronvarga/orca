import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { z } from 'zod'
import { normalizeNativeChatAppearanceSettings } from '../../shared/native-chat/settings/native-chat-appearance-settings'
import { normalizeAgentLaunchChoices } from '../../shared/agent-launch/choices/agent-launch-choices'
import { normalizeTerminalCustomThemes } from '../../shared/terminal-themes/terminal-custom-themes'
import { normalizeTerminalQuickCommands } from '../../shared/terminal/quick-commands/terminal-quick-commands'
import { isTuiAgent } from '../../shared/agent-launch/catalog/tui-agent-config'
import type { TuiAgent } from '../../shared/agent-launch/catalog/tui-agent'
import type { ExecutionHostId } from '../../shared/execution-host/execution-host'

import { normalizeUiLanguage } from '../../shared/i18n/ui-language'
import { normalizeWorktreeVisibilityDefaults } from '../../shared/worktree/visibility/external-worktree-visibility'
const text = lazyZodSchema(() => z.string())

const github = lazyZodSchema(() =>
  z.object({
    owner: text,
    ownerType: z.enum(['organization', 'user']),
    number: z.number().int().positive(),
    host: text.optional()
  })
)

const gitlab = lazyZodSchema(() => z.object({ host: text, path: text }))

const flag = lazyZodSchema(() => z.boolean())

const num = lazyZodSchema(() => z.number().finite())

const strings = lazyZodSchema(() => z.record(text, text))

export const agent = lazyZodSchema(() => z.custom<TuiAgent>(isTuiAgent))

const colors = lazyZodSchema(() => z.record(text, z.string().max(100)))

const ai = lazyZodSchema(() =>
  z.object({
    enabled: flag,
    agentId: z.union([agent, z.literal('custom')]).nullable(),
    selectedModelByAgent: strings,
    selectedThinkingByModel: strings
  })
)

export const appearance = lazyZodSchema(() =>
  z
    .object({
      theme: z.enum(['system', 'dark', 'light']),
      appFontFamily: text,
      editorFontFamily: text,
      editorFontSize: num,
      leftSidebarAppearanceMode: z.enum(['default', 'match-terminal', 'tinted']),
      leftSidebarTintColor: text,
      leftSidebarTintOpacity: num,
      windowBackgroundBlur: flag,
      reduceVisualEffects: flag,
      markdownFontSize: num,
      terminalFontSize: num,
      terminalFontFamily: text,
      terminalFontWeight: num,
      terminalFontWeightBold: num,
      terminalLineHeight: num,
      terminalGpuAcceleration: z.enum(['auto', 'on', 'off']),
      terminalLigatures: z.enum(['auto', 'on', 'off']),
      terminalInlineImages: flag,
      terminalDroppedImagesPreview: flag,
      terminalCursorStyle: z.enum(['bar', 'block', 'underline']),
      terminalCursorBlink: flag,
      terminalThemeDark: text,
      terminalThemeLight: text,
      terminalUseSeparateLightTheme: flag,
      terminalCustomThemes: z.unknown().transform(normalizeTerminalCustomThemes),
      terminalColorOverrides: colors,
      terminalColorOverridesLight: colors,
      terminalColorOverridesSplit: flag,
      terminalDividerColorDark: text,
      terminalDividerColorLight: text,
      terminalDividerThicknessPx: num,
      terminalInactivePaneOpacity: num,
      terminalActivePaneOpacity: num,
      terminalPaneOpacityTransitionMs: num,
      terminalBackgroundOpacity: num,
      terminalMinimumContrastRatio: num,
      terminalPaddingX: num,
      terminalPaddingY: num,
      terminalCursorOpacity: num,
      nativeChatAppearance: z.unknown().transform(normalizeNativeChatAppearanceSettings),
      nativeChatReportView: flag,
      nativeChatTurnDiffSummary: flag,
      nativeChatCiResultLines: flag,
      nativeChatMarkNewMessages: flag,
      nativeChatComposerDetails: flag,
      nativeChatComposerMarkdown: flag,
      compactWorktreeCards: flag,
      experimentalCompactWorktreeCards: flag,
      showTitlebarAppName: flag,
      showTasksButton: flag,
      showAutomationsButton: flag,
      showArtifactsButton: flag,
      showSkillsButton: flag,
      showMobileButton: flag,
      showPinnedWorktreesInGroups: flag,
      rightSidebarOpenByDefault: flag,
      appRailAutoHide: flag,
      experimentalAppRail: flag
    })
    .partial()
)

export const preferences = lazyZodSchema(() =>
  z
    .object({
      uiLanguage: z.unknown().transform(normalizeUiLanguage),
      worktreeVisibilityDefaults: z.unknown().transform(normalizeWorktreeVisibilityDefaults),
      githubProjects: z.object({
        pinned: z.array(github),
        recent: z.array(github.extend({ lastOpenedAt: text })),
        lastViewByProject: z.record(text, z.object({ viewId: text })),
        activeProject: github.nullable()
      }),
      gitlabProjects: z.object({
        pinned: z.array(gitlab),
        recent: z.array(gitlab.extend({ lastOpenedAt: text }))
      }),
      nestWorkspaces: flag,
      autoRenameBranchFromWork: flag,
      refreshLocalBaseRefOnWorktreeCreate: flag,
      branchPrefix: z.enum(['custom', 'none', 'git-username']),
      branchPrefixCustom: text,
      editorAutoSave: flag,
      editorAutoSaveDelayMs: num,
      editorMinimapEnabled: flag,
      editorInlineBlame: flag,
      editorWordWrap: flag,
      editorPreviewTabsEnabled: flag,
      editorFormatOnSave: flag,
      editorInsertFinalNewline: flag,
      richMarkdownSpellcheckEnabled: flag,
      markdownDefaultViewMode: z.enum(['source', 'rich']),
      markdownOutlineVisible: flag,
      markdownFrontmatterDefaultVisible: flag,
      markdownReviewToolsEnabled: flag,
      terminalScrollSensitivity: num,
      terminalFastScrollSensitivity: num,
      terminalTuiScrollSensitivity: num,
      terminalScrollbackRows: num.int().min(0).max(1000000),
      terminalMouseHideWhileTyping: flag,
      terminalRightClickToPaste: flag,
      terminalFocusFollowsMouse: flag,
      terminalClipboardOnSelect: flag,
      terminalCopyTrimsGutter: flag,
      terminalScrollOnUserInput: flag,
      minimizeToTrayOnClose: flag,
      showMenuBarIcon: flag,
      openLinksInApp: flag,
      openLinksInAppModifierInverts: flag,
      openLinksInAppInBackground: flag,
      terminalLinkActionPopoverEnabled: flag,
      showGitIgnoredFiles: flag,
      sourceControlViewMode: z.enum(['list', 'tree']),
      sourceControlCompareAgainstUpstream: flag,
      ctrlTabOrderMode: z.enum(['mru', 'sequential']),
      tabAutoGenerateTitle: flag,
      confirmClosePinnedTab: flag,
      diffDefaultView: z.enum(['inline', 'side-by-side']),
      diffGuessFileEncoding: flag,
      diffWordWrap: flag,
      diffShowWhitespace: flag,
      diffCollapseUnchangedRegions: flag,
      combinedDiffFileTreeVisibleByDefault: flag,
      keepComputerAwakeWhileAgentsRun: flag
    })
    .partial()
)

export const agents = lazyZodSchema(() =>
  z
    .object({
      defaultTuiAgent: z.union([agent, z.literal('blank')]).nullable(),
      disabledTuiAgents: z.array(agent),
      agentDefaultSurface: z.enum(['chat', 'terminal']),
      agentDefaultSurfaceChosen: flag,
      nativeChatResumeWorkOnRestart: flag,
      nativeChatQueueFollowUps: flag,
      nativeChatInlineVisuals: flag,
      nativeChatLinkPreviews: flag,
      nativeChatPromptSuggestions: flag,
      nativeChatAutoName: flag,
      nativeChatComposerSpellcheck: flag,
      nativeChatOpenedPullRequests: flag,
      nativeChatScrollToLatestOnSend: flag,
      nativeChatIdleStopMinutes: num,
      nativeChatProviders: z.record(text, flag),
      nativeChatPromptEnhancement: z.object({
        instructions: text.optional(),
        useSession: flag.optional()
      }),
      nativeChatSessionOptions: z.record(
        text,
        z.object({
          model: text.optional(),
          valuesByModel: z.record(text, z.record(text, z.union([text, flag]))).optional()
        })
      ),
      agentLaunchChoices: z.unknown().transform(normalizeAgentLaunchChoices),
      terminalQuickCommands: z.unknown().transform(normalizeTerminalQuickCommands),
      commitMessageAi: ai.extend({ customPrompt: text }),
      sourceControlAi: ai.extend({ instructionsByOperation: strings })
    })
    .partial()
)

export const notifications = lazyZodSchema(() =>
  z.object({
    enabled: flag,
    agentTaskComplete: flag,
    agentNeedsInput: flag,
    terminalBell: flag,
    suppressWhenFocused: flag,
    customSoundId: z.enum([
      'system',
      'none',
      'two-tone',
      'bong',
      'thump',
      'blip',
      'sonar',
      'blop',
      'ding',
      'clack',
      'beep',
      'custom'
    ]),
    customSoundVolume: num,
    mutedNotificationSourceIds: z.array(
      z.custom<ExecutionHostId>(
        (v) => typeof v === 'string' && /^(local|(?:ssh|runtime):.+)$/.test(v)
      )
    ),
    notifyHiddenWorkspaces: flag,
    dockUnreadBadge: flag
  })
)
