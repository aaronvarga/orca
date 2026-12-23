import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { NativeChatSplitProviderPicker } from './NativeChatSplitProviderDialog'

export const providers = defineFixture({
  width: 560,
  render: () => (
    <div className="h-72 bg-background">
      <NativeChatSplitProviderPicker
        agents={['claude', 'codex']}
        loading={false}
        onPick={() => {}}
        onClose={() => {}}
      />
    </div>
  )
})
