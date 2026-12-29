import { strings } from '../strings'

export type ClassificationLevel = 1 | 2 | 3 | 4 | 5

export interface ClassificationInfo {
  level: ClassificationLevel
  label: string
  /**
   * Literal Tailwind classes for the level accent. Kept as full strings so
   * Tailwind's scanner sees them; never build these by interpolation.
   */
  classes: string
}

const LEVELS: Record<ClassificationLevel, Omit<ClassificationInfo, 'level'>> = {
  1: {
    label: strings['classification.level1'],
    classes: 'border-level-1 text-level-1-ink bg-level-1/10',
  },
  2: {
    label: strings['classification.level2'],
    classes: 'border-level-2 text-level-2-ink bg-level-2/10',
  },
  3: {
    label: strings['classification.level3'],
    classes: 'border-level-3 text-level-3-ink bg-level-3/10',
  },
  4: {
    label: strings['classification.level4'],
    classes: 'border-level-4 text-level-4-ink bg-level-4/10',
  },
  5: {
    label: strings['classification.level5'],
    classes: 'border-level-5 text-level-5-ink bg-level-5/10',
  },
}

export function isClassificationLevel(value: number): value is ClassificationLevel {
  return Number.isInteger(value) && value >= 1 && value <= 5
}

/** Resolve a numeric clearance to its display info. Out of range falls back to level 1. */
export function classificationFor(level: number): ClassificationInfo {
  const safe = isClassificationLevel(level) ? level : 1
  return { level: safe, ...LEVELS[safe] }
}
