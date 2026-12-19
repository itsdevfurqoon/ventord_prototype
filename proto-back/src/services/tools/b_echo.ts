import { registerTool } from './registry.js'

// Lane B tool placeholder. Real implementation will be added by Lane B.
registerTool({
  name: 'b_echo',
  description: 'Lane B placeholder tool that echoes input.',
  lane: 'b',
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string' },
    },
    required: ['text'],
    additionalProperties: false,
  },
  execute: async (args) => {
    const a = (args ?? {}) as { text?: string }
    return { echo: a.text ?? '' }
  },
})
