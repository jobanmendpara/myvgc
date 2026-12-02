import type { Calendar } from '../src/schema'

/**
 * A calendar like the one a fresh install is seeded with, for tests. Built here rather than read
 * from the app, so tests say which dates they rely on and don't move when an install's do.
 */
export const calendar: Calendar = {
  regulations: [
    { regulation: 'M-A', start: '2026-04-08', end: '2026-06-16' },
    { regulation: 'M-B', start: '2026-06-17', end: '2026-09-08' },
    { regulation: 'M-C', start: '2026-09-09', end: '2026-12-01' },
    { regulation: 'M-D', start: '2026-12-02', end: '2027-03-02' },
  ],
  seasons: [
    { id: '2026', name: '2026 Season', start: '2026-04-08', end: '2026-08-30', partial: true },
    { id: '2027', name: '2027 Season', start: '2026-08-31', partial: false },
  ],
}
