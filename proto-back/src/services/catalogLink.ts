export type CatalogLink = {
  id: string
  token: string
  conversation_id: string | null
  query: string | null
  expires_at: string | null
  created_at: string
}

/**
 * STUB: Lane B implements. Throws "not ready" until implemented.
 */
export async function createCatalogLink(_conversationId: string, _query: string): Promise<CatalogLink> {
  throw new Error('not ready')
}
