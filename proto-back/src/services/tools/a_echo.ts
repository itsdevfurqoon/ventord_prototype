import { registerTool } from './registry.js'

// Lane A tool placeholder. Real implementation will be added by Lane A.
registerTool({
  name: 'a_echo',
  description: 'Lane A placeholder tool that echoes input.',
  lane: 'a',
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
