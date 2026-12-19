import { useEffect, useState } from 'react'
import { Icon } from '../../components/icons'
import { Modal } from '../../components/Modal'
import { ApiError } from '../../lib/api'
import { faqApi, type Faq } from '../../lib/laneAApi'
import { inputClass, Label, Panel, Switch } from './ui'

type Draft = { id: string | null; question: string; answer: string; active: boolean }

const emptyDraft: Draft = { id: null, question: '', answer: '', active: true }

export function Knowledge({ onToast }: { onToast: (m: string) => void }) {
  const [faqs, setFaqs] = useState<Faq[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<Faq | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    faqApi.list()
      .then((res) => { if (live) setFaqs(res.faqs) })
      .catch((e) => { if (live) onToast(e instanceof ApiError ? e.message : 'Could not load FAQs.') })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [onToast])

  async function save() {
    if (!draft) return
    if (!draft.question.trim() || !draft.answer.trim()) {
      setError('Add both a question and an answer.')
      return
    }
    setError('')
    setSaving(true)
    try {
      const body = { question: draft.question.trim(), answer: draft.answer.trim(), active: draft.active }
      const res = draft.id ? await faqApi.update(draft.id, body) : await faqApi.create(body)
      setFaqs((list) => draft.id ? list.map((f) => f.id === draft.id ? res.faq : f) : [...list, res.faq])
      setDraft(null)
      onToast(draft.id ? 'FAQ updated.' : 'FAQ added.')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save this FAQ.')
    } finally {
      setSaving(false)
    }
  }

  async function toggle(faq: Faq) {
    try {
      const res = await faqApi.update(faq.id, { question: faq.question, answer: faq.answer, active: !faq.active })
      setFaqs((list) => list.map((f) => f.id === faq.id ? res.faq : f))
      onToast(res.faq.active ? 'FAQ is active.' : 'FAQ is inactive.')
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : 'Could not update this FAQ.')
    }
  }

  async function remove() {
    if (!deleting) return
    setSaving(true)
    try {
      await faqApi.remove(deleting.id)
      setFaqs((list) => list.filter((f) => f.id !== deleting.id))
      setDeleting(null)
      onToast('FAQ deleted.')
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : 'Could not delete this FAQ.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel
      title="Knowledge base"
      subtitle="Answers your assistant can use when customers ask common questions."
      footer={<button type="button" onClick={() => { setError(''); setDraft({ ...emptyDraft }) }} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white hover:bg-brand-700"><Icon name="plus" className="h-4 w-4" /> Add FAQ</button>}
    >
      {loading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}</div>
      ) : faqs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center">
          <p className="font-semibold text-slate-800">No FAQs yet</p>
          <p className="mt-1 text-sm text-slate-500">Add answers to questions customers ask often.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
          {faqs.map((faq) => (
            <li key={faq.id} className="flex items-start gap-3 bg-white px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{faq.question}</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{faq.answer}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Switch checked={faq.active} onChange={() => toggle(faq)} label={`${faq.active ? 'Deactivate' : 'Activate'} ${faq.question}`} />
                <button type="button" onClick={() => { setError(''); setDraft({ id: faq.id, question: faq.question, answer: faq.answer, active: faq.active }) }} aria-label={`Edit ${faq.question}`} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Icon name="edit" className="h-4 w-4" /></button>
                <button type="button" onClick={() => setDeleting(faq)} aria-label={`Delete ${faq.question}`} className="grid h-9 w-9 place-items-center rounded-lg text-red-500 hover:bg-red-50"><Icon name="trash" className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <Modal title={draft.id ? 'Edit FAQ' : 'Add FAQ'} onClose={() => setDraft(null)}>
          <div className="space-y-4">
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <div>
              <Label htmlFor="faq-question">Question</Label>
              <input id="faq-question" data-autofocus value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} maxLength={300} className={inputClass()} />
            </div>
            <div>
              <Label htmlFor="faq-answer">Answer</Label>
              <textarea id="faq-answer" rows={4} value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} maxLength={2000} className={inputClass()} />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
              <span className="text-sm font-semibold text-slate-800">Active</span>
              <Switch checked={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} label="FAQ active" />
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDraft(null)} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" onClick={save} disabled={saving} className="flex-1 rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-70">{saving ? 'Saving…' : draft.id ? 'Save FAQ' : 'Add FAQ'}</button>
            </div>
          </div>
        </Modal>
      )}

      {deleting && (
        <Modal title="Delete this FAQ?" onClose={() => setDeleting(null)}>
          <div className="space-y-4">
            <p className="text-slate-600"><b className="text-slate-900">{deleting.question}</b> will be removed from your knowledge base.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDeleting(null)} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" onClick={remove} disabled={saving} className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 font-semibold text-white hover:bg-red-700 disabled:opacity-70">Delete</button>
            </div>
          </div>
        </Modal>
      )}
    </Panel>
  )
}
