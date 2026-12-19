import { z } from 'zod'

// An error that is safe to show to the user. `code` lets the frontend react to it
// (for example "email_not_confirmed").
export class HttpError extends Error {
  status: number
  code: string | undefined

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

// Validates `data` against a zod schema, or throws a 400 with a readable message.
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data)
  if (!result.success) {
    const issue = result.error.issues[0]
    const where = issue && issue.path.length > 0 ? `${issue.path.join('.')}: ` : ''
    throw new HttpError(400, `${where}${issue?.message ?? 'Invalid request.'}`)
  }
  return result.data
}
