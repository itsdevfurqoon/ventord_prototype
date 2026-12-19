import { admin } from '../agent/supabase.js'

export type MessageRole = 'customer' | 'agent' | 'seller' | 'system'
export type MessageType = 'text' | 'buttons' | 'list' | 'cta_url' | 'image'

export type MessageRow = {
  id: string
  conversation_id: string
  role: MessageRole
  type: MessageType
  content: string | null
  payload: unknown | null
  tool_trace: unknown | null
  created_at: string
}

export async function addMessage(
  conversationId: string,
  role: MessageRole,
  type: MessageType,
  content: string | null,
  payload?: unknown,
  toolTrace?: unknown,
): Promise<MessageRow> {
  const { data, error } = await admin
    .from('messages')
    .insert({
      conversation_id: conversationId,
      role,
      type,
      content,
      payload: payload ?? null,
      tool_trace: toolTrace ?? null,
    })
    .select('id, conversation_id, role, type, content, payload, tool_trace, created_at')
    .single()

  if (error || !data) {
    throw new Error(`Could not save message: ${error?.message ?? 'unknown error'}`)
  }

  // Keep conversation recency/unread state sensible.
  const touch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (role === 'customer') touch.unread = true
  await admin.from('conversations').update(touch).eq('id', conversationId)

  return data as MessageRow
}
