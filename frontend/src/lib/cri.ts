/**
 * Pure CRI v1.0 business logic. This module intentionally has no UI, API,
 * database, or browser dependencies.
 */

export const CRI_PILLARS = [
  'selfAwareness',
  'skillReadiness',
  'practicalExperience',
  'careerPlanning',
  'professionalReadiness',
] as const;

export type CriPillar = (typeof CRI_PILLARS)[number];
export type CriResponseScore = 0 | 1 | 2 | 3 | 4;
export type CriResponse = CriResponseScore | null | undefined | 'N/A';

export const CRI_PILLAR_WEIGHTS: Readonly<Record<CriPillar, number>> = {
  selfAwareness: 0.2,
  skillReadiness: 0.25,
  practicalExperience: 0.2,
  careerPlanning: 0.2,
  professionalReadiness: 0.15,
};

const NORMALIZED_RESPONSE_SCORES: Readonly<Record<CriResponseScore, number>> = {
  0: 0,
  1: 25,
  2: 50,
  3: 75,
  4: 100,
};

export type CriCategory = 'Foundation' | 'Developing' | 'Progressing' | 'Career Ready';

export interface CriPillarScore {
  status: 'complete';
  /** Unrounded arithmetic mean of valid normalized responses. */
  rawScore: number;
  /** Two-decimal display value, rounded half up. */
  displayScore: number;
  validResponseCount: number;
}

export interface CriIncompletePillar {
  status: 'incomplete';
  validResponseCount: 0;
}

export type CriPillarResult = CriPillarScore | CriIncompletePillar;
export type CriPillarResults = Readonly<Record<CriPillar, CriPillarResult>>;

export interface CriCompleteResult {
  status: 'complete';
  pillars: CriPillarResults;
  overall: {
    /** Unrounded weighted score; aggregation uses unrounded pillar means. */
    rawScore: number;
    /** One-decimal display score, rounded half up. */
    displayScore: number;
    /** Assigned from displayScore as specified by CRI v1.0. */
    category: CriCategory;
  };
}

export interface CriIncompleteResult {
  status: 'incomplete';
  pillars: CriPillarResults;
  incompletePillars: readonly CriPillar[];
}

export interface CriValidationIssue {
  path: string;
  message: string;
}

export interface CriInvalidResult {
  status: 'invalid';
  errors: readonly CriValidationIssue[];
}

export type CriResult = CriCompleteResult | CriIncompleteResult | CriInvalidResult;

export type CriAssessmentInput = Partial<Readonly<Record<CriPillar, readonly CriResponse[]>>>;

/** Map the approved 0–4 response rubric to its fixed normalized score. */
export function normalizeCriResponse(score: CriResponseScore): number {
  if (!isScoredResponse(score)) {
    throw new RangeError('CRI response score must be an integer from 0 to 4.');
  }
  return NORMALIZED_RESPONSE_SCORES[score];
}

/**
 * Calculate a pillar mean from valid responses. Missing and N/A responses are
 * excluded; a pillar with no valid responses has no score and is incomplete.
 */
function calculateCriPillar(responses: readonly CriResponse[]): CriPillarResult {
  const validScores = responses
    .filter(isScoredResponse)
    .map((response) => normalizeCriResponse(response));

  if (validScores.length === 0) {
    return { status: 'incomplete', validResponseCount: 0 };
  }

  const rawScore = validScores.reduce((sum, score) => sum + score, 0) / validScores.length;
  return {
    status: 'complete',
    rawScore,
    displayScore: roundHalfUp(rawScore, 2),
    validResponseCount: validScores.length,
  };
}

/**
 * Validate untrusted assessment data and calculate a final CRI only when all
 * five required pillars contain at least one valid response.
 */
export function calculateCri(input: unknown): CriResult {
  if (!isRecord(input)) {
    return invalid([{ path: '', message: 'Assessment must be an object.' }]);
  }

  const errors: CriValidationIssue[] = [];
  for (const key of Object.keys(input)) {
    if (!isCriPillar(key)) {
      errors.push({ path: key, message: 'Unknown CRI pillar.' });
    }
  }

  const pillars = {} as Record<CriPillar, CriPillarResult>;

  for (const pillar of CRI_PILLARS) {
    const value = input[pillar];
    if (value === undefined) {
      pillars[pillar] = { status: 'incomplete', validResponseCount: 0 };
      continue;
    }

    if (!Array.isArray(value)) {
      errors.push({ path: pillar, message: 'Pillar responses must be an array.' });
      pillars[pillar] = { status: 'incomplete', validResponseCount: 0 };
      continue;
    }

    value.forEach((response: unknown, index: number) => {
      if (!isMissingOrNotApplicable(response) && !isScoredResponse(response)) {
        errors.push({
          path: `${pillar}[${index}]`,
          message: 'Response must be an integer from 0 to 4, null, undefined, or "N/A".',
        });
      }
    });

    if (value.some((response: unknown) => !isMissingOrNotApplicable(response) && !isScoredResponse(response))) {
      pillars[pillar] = { status: 'incomplete', validResponseCount: 0 };
      continue;
    }

    pillars[pillar] = calculateCriPillar(value as CriResponse[]);
  }

  if (errors.length > 0) return invalid(errors);

  const incompletePillars = CRI_PILLARS.filter((pillar) => pillars[pillar].status === 'incomplete');
  if (incompletePillars.length > 0) {
    return { status: 'incomplete', pillars, incompletePillars };
  }

  // The complete check above narrows every pillar to a scored result.
  const rawScore = CRI_PILLARS.reduce((sum, pillar) => {
    const pillarResult = pillars[pillar];
    return sum + (pillarResult.status === 'complete' ? pillarResult.rawScore * CRI_PILLAR_WEIGHTS[pillar] : 0);
  }, 0);
  const displayScore = roundHalfUp(rawScore, 1);

  return {
    status: 'complete',
    pillars,
    overall: {
      rawScore,
      displayScore,
      category: categoryFor(displayScore),
    },
  };
}

function categoryFor(displayScore: number): CriCategory {
  if (displayScore < 40) return 'Foundation';
  if (displayScore < 60) return 'Developing';
  if (displayScore < 80) return 'Progressing';
  return 'Career Ready';
}

/** Scores are non-negative, so Math.round implements the approved half-up tie rule. */
function roundHalfUp(value: number, decimalPlaces: number): number {
  const factor = 10 ** decimalPlaces;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function isScoredResponse(value: unknown): value is CriResponseScore {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 4;
}

function isMissingOrNotApplicable(value: unknown): value is null | undefined | 'N/A' {
  return value === null || value === undefined || value === 'N/A';
}

function isCriPillar(value: string): value is CriPillar {
  return (CRI_PILLARS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalid(errors: readonly CriValidationIssue[]): CriInvalidResult {
  return { status: 'invalid', errors };
}
