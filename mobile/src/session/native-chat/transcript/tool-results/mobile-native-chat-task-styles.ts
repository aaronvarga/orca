import { StyleSheet } from 'react-native'
import { radii, spacing, typography, type MobilePalette } from '../../../../theme/mobile-theme'
import type { ViewStyle, TextStyle } from 'react-native'

export function taskStyles(colors: MobilePalette) {
  return {
    taskCard: {
      gap: spacing.xs,
      paddingVertical: spacing.xs
    },
    taskHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6
    },
    taskTitle: {
      fontWeight: '500'
    },
    taskList: {
      gap: spacing.xs,
      paddingVertical: spacing.xs
    },
    taskRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6
    },
    taskIcon: {
      justifyContent: 'center'
    },
    taskText: {
      flexShrink: 1,
      color: colors.textMuted
    },
    taskEta: {
      fontFamily: typography.monoFamily,
      color: colors.textMuted,
      backgroundColor: colors.bgPanel,
      borderColor: colors.borderSubtle,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: radii.pill,
      paddingHorizontal: spacing.xs,
      paddingVertical: 2,
      flexShrink: 0
    },
    taskActive: {
      color: colors.textPrimary,
      fontWeight: '500'
    },
    taskDisclosure: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: 2
    }
  } satisfies Record<string, ViewStyle | TextStyle>
}
