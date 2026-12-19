import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'
import { env } from '../env.js'
import { getHistory } from '../store/conversations.js'
import { llm } from './client.js'
import { SYSTEM_PROMPT } from './prompt.js'
import { runTool, toolsFor, type AgentContext } from './tools.js'

const MAX_LOOPS = 6
const FALLBACK = 'Sorry, I could not finish that. Please try again or ask in a different way.'

export type ToolTrace = { name: string; arguments: unknown; result: unknown }

export async function runAgent(
  conversationId: string,
  message: string,
  ctx: AgentContext = {},
): Promise<{ reply: string; trace: ToolTrace[] }> {
  const history = getHistory(conversationId)
  // Work on a copy, and only commit to the stored history once the turn succeeds.
  const turn: ChatCompletionMessageParam[] = [{ role: 'user', content: message }]
  const trace: ToolTrace[] = []
  const tools = toolsFor(ctx)

  for (let loop = 0; loop < MAX_LOOPS; loop++) {
    const messages: ChatCompletionMessageParam[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history,
      ...turn,
    ]
    let completion
    try {
      completion = await llm.chat.completions.create({ model: env.AI_MODEL, messages, tools })
    } catch (error) {
      if (env.AI_MODEL_FALLBACK === env.AI_MODEL) throw error
      completion = await llm.chat.completions.create({ model: env.AI_MODEL_FALLBACK, messages, tools })
    }

    const msg = completion.choices[0]?.message
    if (!msg) break

    const calls = (msg.tool_calls ?? []).filter((c) => c.type === 'function')

    // No tool requested: this is the final reply.
    if (calls.length === 0) {
      const reply = msg.content?.trim() || FALLBACK
      history.push(...turn, { role: 'assistant', content: reply })
      return { reply, trace }
    }

    turn.push({ role: 'assistant', content: msg.content ?? null, tool_calls: calls })

    for (const call of calls) {
      const result = await runTool(call.function.name, call.function.arguments, ctx)
      let parsedArgs: unknown = call.function.arguments
      try {
        parsedArgs = JSON.parse(call.function.arguments || '{}')
      } catch {
        // keep the raw string in the trace
      }
      trace.push({ name: call.function.name, arguments: parsedArgs, result })
      turn.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
    }
  }

  // Hit the loop cap without a final answer.
  history.push(...turn, { role: 'assistant', content: FALLBACK })
  return { reply: FALLBACK, trace }
}
