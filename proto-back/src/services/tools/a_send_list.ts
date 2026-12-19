import { z } from 'zod'
import { registerTool } from './registry.js'

const argsSchema = z.object({
  text: z.string().trim().min(1).max(300),
  button: z.string().trim().min(1).max(40).default('View options'),
  sections: z.array(z.object({
    title: z.string().trim().min(1).max(60),
    rows: z.array(z.object({ id: z.string().trim().min(1).max(60), title: z.string().trim().min(1).max(60), description: z.string().trim().max(80).optional() })).min(1).max(10)
  })).min(1).max(5),
})

registerTool({
  name: 'send_list',
  description: 'Send a list message with sections/rows.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string' },
      button: { type: 'string' },
      sections: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, rows: { type: 'array', items: { type: 'object', properties: { id: {type:'string'}, title:{type:'string'}, description:{type:'string'} }, required:['id','title'], additionalProperties:false } } }, required:['title','rows'], additionalProperties:false } }
    },
    required: ['text','sections'],
    additionalProperties: false,
  },
  async execute(raw) {
    const input = argsSchema.parse(raw)
    return { ok: true, ...input }
  },
})
