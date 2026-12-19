import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'

// In-memory only: conversations are lost when the server restarts.
const conversations = new Map<string, ChatCompletionMessageParam[]>()

export function getHistory(conversationId: string): ChatCompletionMessageParam[] {
  let history = conversations.get(conversationId)
  if (!history) {
    history = []
    conversations.set(conversationId, history)
  }
  return history
}
