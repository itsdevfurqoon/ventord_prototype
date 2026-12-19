export type Tone = 'friendly' | 'professional' | 'playful'

export type DayHours = { day: string; open: boolean; from: string; to: string }

export type SetupData = {
  name: string
  phone: string
  niches: string[]
  address: string
  hours: DayHours[]
  assistantName: string
  tone: Tone
}

export const NICHES = ['Fashion', 'Beauty', 'Other'] as const

export const DEFAULT_HOURS: DayHours[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
].map((day) => ({ day, open: day !== 'Sunday', from: '09:00', to: '18:00' }))

export const TONES: { value: Tone; label: string; hint: string }[] = [
  { value: 'friendly', label: 'Friendly', hint: 'Warm and chatty, like a neighbour.' },
  { value: 'professional', label: 'Professional', hint: 'Polite, clear and to the point.' },
  { value: 'playful', label: 'Playful', hint: 'Fun, upbeat and a little cheeky.' },
]

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024
