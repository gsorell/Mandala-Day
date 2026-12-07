/**
 * One-off dedications shown on the Today screen on a single calendar date.
 *
 * Keys are full local dates (`yyyy-MM-dd`), not month-day, on purpose: an entry
 * appears on exactly that day and is gone the next morning without another
 * release. An entry for a past date is inert and can be deleted at leisure.
 *
 * Wording follows the rule in `teachings.ts`: the English is an original
 * rendering of the public-domain Pāli, not a quote from any modern translation.
 */

import { format } from 'date-fns';

export interface SpecialDay {
  teaching: string;
  source: string;
  /** Original Pāli, revealed on tap. */
  pali?: string;
  dedication: string;
}

export const SPECIAL_DAYS: Record<string, SpecialDay> = {
  // Mom's birthday.
  '2026-12-09': {
    teaching:
      'Mother and father do much for their children. They raise them, nourish them, and show them this world.',
    source: 'Aṅguttara Nikāya · Kataññu Sutta',
    pali:
      'Bahukārā mātāpitaro puttānaṃ, āpādakā, posakā, imassa lokassa dassetāro.',
    dedication: "Today's practice is dedicated to my mother, Deborah. Happy birthday, Mom.",
  },
  // My wife's birthday. Verse from AN 4.55 (Nakulapitā and Nakulamātā).
  '2026-12-15': {
    teaching:
      'Both faithful, both generous, gentle, living by the Dhamma: such a husband and wife speak lovingly to one another.',
    source: 'Aṅguttara Nikāya · Samajīvī Sutta',
    pali:
      'Ubho saddhā vadaññū ca, saññatā dhammajīvino; te honti jānipatayo, aññamaññaṃ piyaṃvadā.',
    dedication: "Today's practice is dedicated to my wife, Mariell. Happy birthday, my love.",
  },
};

/**
 * Preview switch: set to a key of SPECIAL_DAYS to show that entry today.
 * Only honoured in development builds, so a forgotten value can't ship.
 */
const DEV_PREVIEW_DATE: string | null = null;

export const specialDayFor = (date: Date = new Date()): SpecialDay | undefined => {
  if (__DEV__ && DEV_PREVIEW_DATE) return SPECIAL_DAYS[DEV_PREVIEW_DATE];
  return SPECIAL_DAYS[format(date, 'yyyy-MM-dd')];
};
