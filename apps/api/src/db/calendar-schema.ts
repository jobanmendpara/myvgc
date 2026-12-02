import { boolean, date, pgTable, text } from 'drizzle-orm/pg-core'

// The install's calendar (ADR 39). Both tables are read ordered by `start`. Postgres `date`
// values come back as `YYYY-MM-DD`, the core's `CalendarDate`.

/** A Regulation, keyed by its name, which Teams and Tournaments store. */
export const regulation = pgTable('regulation', {
  name: text('name').primaryKey(),
  start: date('start').notNull(),
  // Null until it is announced.
  end: date('end'),
})

/** A Season, keyed by the year it ends in, such as `2027`. */
export const season = pgTable('season', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  start: date('start').notNull(),
  // Null until it is announced.
  end: date('end'),
  partial: boolean('partial').notNull().default(false),
})
