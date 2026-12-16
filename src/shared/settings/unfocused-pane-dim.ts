export const DEFAULT_UNFOCUSED_PANE_DIM = 45

export function resolveUnfocusedPaneDim(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : DEFAULT_UNFOCUSED_PANE_DIM
}
