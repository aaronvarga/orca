import { AgentTerminalPreviewSurface } from './AgentTerminalPreviewSurface'
import type { TerminalComposerSendResult } from '../../terminal-pane/composer/terminal-composer-send'
import { createPreviewTerminalComposerSend } from './preview-terminal-composer-send'
import type { TerminalPreviewProps } from './terminal-preview-props'
import { useTerminalPreviewAppearance } from './use-terminal-preview-appearance'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSystemPrefersDark } from '@/hooks/theme/use-system-prefers-dark'
import { TerminalKittyKeyboardModeTracker } from '../../../../../shared/terminal/protocol/input-modes/terminal-kitty-keyboard-mode-tracker'
import { replayPreviewConnectionSnapshot } from './transport/preview-terminal-snapshot-replay'
import { useEffectiveMacOptionAsAlt } from '@/lib/keyboard-layout/use-effective-mac-option-as-alt'
import {
  buildPreviewAppearanceOptions,
  buildPreviewTerminalOptions,
  previewAdvertisesKittyKeyboard
} from '../../standalone-terminal/rendering/preview-terminal-options'
import { syncPreviewTerminalLigatures } from '../../standalone-terminal/rendering/preview-terminal-ligatures'
  const { terminalTheme, terminalMode, terminalForcedColors } = useTerminalPreviewAppearance(settings, systemPrefersDark)
