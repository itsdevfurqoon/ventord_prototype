import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, userIdOf } from '../middleware/auth.js'
import { getBusinessId } from '../lib/business.js'
import { HttpError, parse } from '../lib/errors.js'
import { generateAndSaveDailyReport, listReports } from '../services/reports.js'

export const reportsRouter = Router()

const runBody = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).optional()

reportsRouter.get('/', requireAuth, async (req, res) => {
  const businessId = await getBusinessId(userIdOf(req))
  const reports = await listReports(30, businessId)
  res.json({ reports })
})

reportsRouter.post('/run', requireAuth, async (req, res) => {
  const businessId = await getBusinessId(userIdOf(req))
  const body = parse(runBody, req.body ?? {})
  const report = await generateAndSaveDailyReport(body?.date, businessId)
  res.json({ report })
})

export default reportsRouter
