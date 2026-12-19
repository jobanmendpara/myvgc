import {
  type Calendar,
  type CalendarDate,
  type NewTournament,
  type Regulation,
  type TournamentView,
  fromMinorUnits,
  regulationOn,
  toMinorUnits,
  today,
} from '@myvgc/core/schema'
import type { TournamentFormValues } from '@/components/TournamentForm.vue'

/**
 * A new Tournament's Regulation: the one in force on its date, on the calendar this device last
 * had. Blank before the device has ever had one; the API then fills it in.
 */
export const defaultRegulation = (calendar: Calendar, date: CalendarDate): Regulation =>
  calendar.regulations.length ? regulationOn(calendar, date) : ''

/**
 * The Regulation a new Tournament's form moves to while the User hasn't picked one: the one in
 * force on its start date, worked out again when the date changes or a calendar reaches the open
 * form (MYVGC-717). Nothing while the start date isn't a whole date yet.
 */
export function followedRegulation(calendar: Calendar, startDate: string): Regulation | undefined {
  return /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? defaultRegulation(calendar, startDate) : undefined
}

/** A blank form for a Tournament starting today, with the currency the User used last. */
export function blankTournament(calendar: Calendar, lastCurrency = ''): TournamentFormValues {
  const startDate = today()
  return {
    name: '',
    startDate,
    endDate: '',
    eventTier: 'local',
    online: false,
    regulation: defaultRegulation(calendar, startDate),
    defaultBestOf: 1,
    location: '',
    organizer: '',
    entryFeeAmount: '',
    entryFeeCurrency: lastCurrency,
    championshipPoints: '',
    playerCount: '',
    link: '',
    placement: '',
    dropped: false,
    notes: '',
  }
}

/** The currency on the User's most recently created Tournament with an Entry fee. */
export function lastCurrency(tournaments: TournamentView[] | undefined): string {
  const withFee = (tournaments ?? []).filter((t) => t.entryFee)
  withFee.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return withFee[0]?.entryFee?.currency ?? ''
}

/** The form for an existing Tournament. */
export function tournamentToForm(t: TournamentView): TournamentFormValues {
  const count = (n: number | null) => (n === null ? '' : String(n))
  return {
    name: t.name,
    startDate: t.startDate,
    endDate: t.endDate ?? '',
    eventTier: t.eventTier,
    online: t.online,
    regulation: t.regulation,
    defaultBestOf: t.defaultBestOf,
    location: t.location ?? '',
    organizer: t.organizer ?? '',
    entryFeeAmount: t.entryFee ? fromMinorUnits(t.entryFee.amount, t.entryFee.currency) : '',
    entryFeeCurrency: t.entryFee?.currency ?? '',
    championshipPoints: count(t.championshipPoints),
    playerCount: count(t.playerCount),
    link: t.link ?? '',
    placement: count(t.placement),
    dropped: t.dropped,
    notes: t.notes,
  }
}

/** A whole Tournament as the API takes it, for creating one or saving every field. */
export type TournamentBody = Required<Omit<NewTournament, 'id' | 'regulation'>> &
  Pick<NewTournament, 'regulation'>

/**
 * What the API takes from the form. Blank optional fields are sent as "not given"; amounts and
 * counts that aren't numbers are reported here, against their field.
 */
export function formToBody(
  values: TournamentFormValues,
): { ok: true; body: TournamentBody } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const count = (field: keyof TournamentFormValues, text: string) => {
    if (!text.trim()) return null
    if (/^\s*\d+\s*$/.test(text)) return Number(text)
    errors[field] = 'Use a whole number.'
    return null
  }

  let entryFee: TournamentBody['entryFee'] = null
  const currency = values.entryFeeCurrency.trim().toUpperCase()
  if (values.entryFeeAmount.trim()) {
    if (!/^[A-Z]{3}$/.test(currency)) {
      errors['entryFee.currency'] = 'Choose the currency you paid in, such as USD.'
    } else {
      const amount = toMinorUnits(values.entryFeeAmount, currency)
      if (amount === undefined) errors['entryFee.amount'] = 'Use an amount such as 25.00.'
      else entryFee = { amount, currency }
    }
  }

  const body: TournamentBody = {
    name: values.name,
    startDate: values.startDate,
    endDate: values.endDate || null,
    eventTier: values.eventTier,
    online: values.online,
    // Left out while blank, for the API to fill in from the Tournament's date.
    regulation: values.regulation || undefined,
    defaultBestOf: values.defaultBestOf,
    location: values.location || null,
    organizer: values.organizer || null,
    entryFee,
    championshipPoints: count('championshipPoints', values.championshipPoints),
    playerCount: count('playerCount', values.playerCount),
    link: values.link || null,
    placement: count('placement', values.placement),
    dropped: values.dropped,
    notes: values.notes,
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, body }
}
