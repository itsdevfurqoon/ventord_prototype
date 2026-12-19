import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { readdir } from 'node:fs/promises'

export type RegisteredTool = {
  name: string
  description: string
  parameters: Record<string, unknown>
  execute: (args: unknown, ctx?: unknown) => Promise<unknown> | unknown
  /** Optional lane marker (e.g. "a" | "b") */
  lane?: string
}

const registry = new Map<string, RegisteredTool>()
let loaded = false

export function registerTool(definition: RegisteredTool): RegisteredTool {
  if (!definition?.name) throw new Error('registerTool: name is required')
  registry.set(definition.name, definition)
  return definition
}

export function getRegisteredTools(): RegisteredTool[] {
  return [...registry.values()]
}

export function getTool(name: string): RegisteredTool | undefined {
  return registry.get(name)
}

export async function loadTools(): Promise<RegisteredTool[]> {
  if (loaded) return getRegisteredTools()

  const toolsDir = path.resolve(import.meta.dirname, './tools')
  let entries: string[] = []
  try {
    entries = await readdir(toolsDir)
  } catch {
    // No tools dir yet.
    loaded = true
    return []
  }

  const files = entries
    .filter((f) => /\.(ts|js|mts|mjs)$/.test(f))
    .filter((f) => !f.endsWith('.d.ts'))
    .sort()

  for (const file of files) {
    const full = path.join(toolsDir, file)
    try {
      await import(pathToFileURL(full).href)
    } catch (err) {
      // A broken tool file should not prevent other tools from loading.
      console.error(`[tools] Failed to load ${file}:`, err instanceof Error ? err.message : err)
    }
  }

  loaded = true
  return getRegisteredTools()
}

// For tests/dev: reset registry state.
export function _resetToolsForTests() {
  registry.clear()
  loaded = false
}
