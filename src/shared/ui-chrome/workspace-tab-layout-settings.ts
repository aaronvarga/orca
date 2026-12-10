import type { CommandCenterPresentation } from './command-center-presentation'

export type WorkspaceTabLayoutSettings = {
  workspaceTabLayouts?: Record<
    string,
    Pick<CommandCenterPresentation, 'layout' | 'columns' | 'rows'> & { keepGrouped?: boolean }
  >
}
