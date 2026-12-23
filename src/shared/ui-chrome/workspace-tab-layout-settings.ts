import type { CommandCenterPresentation } from './command-center-presentation'

export type WorkspaceTabLayoutSettings = {
  workspaceTabLayouts?: Record<
    string,
    Pick<CommandCenterPresentation, 'columns' | 'rows'> & {
      layout: Exclude<CommandCenterPresentation['layout'], 'triage-inbox'>
      keepGrouped?: boolean
    }
  >
}
