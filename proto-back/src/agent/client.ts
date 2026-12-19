import OpenAI from 'openai'
import { env } from '../env.js'

// The configured AI provider exposes an OpenAI-compatible API.
export const llm = new OpenAI({
  apiKey: env.AI_API_KEY,
  baseURL: env.AI_BASE_URL,
})
