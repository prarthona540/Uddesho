import { describe, expect, it } from 'vitest';
import {
  calculateCri,
  normalizeCriResponse,
  type CriAssessmentInput,
  type CriPillar,
} from './cri';

const fullAssessment = (score: 0 | 1 | 2 | 3 | 4): CriAssessmentInput => ({
  selfAwareness: [score],
  skillReadiness: [score],
  practicalExperience: [score],
  careerPlanning: [score],
  professionalReadiness: [score],
});

const repeatedLevelSum = (responseCount: number, totalLevel: number) => [
  ...Array(Math.floor(totalLevel / 4)).fill(4),
  ...(totalLevel % 4 ? [totalLevel % 4] : []),
  ...Array(responseCount - Math.floor(totalLevel / 4) - (totalLevel % 4 ? 1 : 0)).fill(0),
];

const getPillarResult = (pillar: CriPillar, responses: CriAssessmentInput[CriPillar]) => {
  const result = calculateCri({
    selfAwareness: [0],
    skillReadiness: [0],
    practicalExperience: [0],
    careerPlanning: [0],
    professionalReadiness: [0],
    [pillar]: responses,
  });
  if (!('pillars' in result)) throw new Error('Expected valid pillar fixture.');
  return result.pillars[pillar];
};

describe('normalizeCriResponse', () => {
  it.each([
    [0, 0],
    [1, 25],
    [2, 50],
    [3, 75],
    [4, 100],
  ] as const)('maps response %i to %i', (response, expected) => {
    expect(normalizeCriResponse(response)).toBe(expected);
  });
});

describe('per-pillar calculations', () => {
  it.each([
    ['self awareness', [0, 1, 2, 4], 43.75],
    ['skill readiness', [1, 2, 3], 50],
    ['practical experience', [0, 3, 4], 58.33],
    ['career planning', [2, 2, 4], 66.67],
    ['professional readiness', [0, 4], 50],
  ] as const)('calculates the %s pillar mean', (_pillar, responses, displayScore) => {
    const pillarMap: Record<string, CriPillar> = {
      'self awareness': 'selfAwareness',
      'skill readiness': 'skillReadiness',
      'practical experience': 'practicalExperience',
      'career planning': 'careerPlanning',
      'professional readiness': 'professionalReadiness',
    };
    const result = getPillarResult(pillarMap[_pillar], responses);

    expect(result.status).toBe('complete');
    if (result.status === 'complete') {
      expect(result.displayScore).toBe(displayScore);
      expect(result.validResponseCount).toBe(responses.length);
    }
  });

  it('excludes missing and N/A responses from the mean', () => {
    expect(getPillarResult('selfAwareness', [4, null, undefined, 'N/A', 0])).toMatchObject({
      status: 'complete',
      rawScore: 50,
      displayScore: 50,
      validResponseCount: 2,
    });
  });

  it('rounds a half-cent pillar score upward for display', () => {
    const responses = repeatedLevelSum(200, 297); // 25 × (297 / 200) = 37.125
    const result = getPillarResult('selfAwareness', responses);

    expect(result).toMatchObject({ status: 'complete', rawScore: 37.125, displayScore: 37.13 });
  });

  it('marks a pillar with no valid responses incomplete', () => {
    expect(getPillarResult('selfAwareness', [null, undefined, 'N/A'])).toEqual({
      status: 'incomplete',
      validResponseCount: 0,
    });
  });
});

describe('calculateCri', () => {
  it('calculates a weighted score using unrounded pillar means', () => {
    const result = calculateCri({
      selfAwareness: [4],
      skillReadiness: [4],
      practicalExperience: [2, 3], // 62.5 raw, 62.50 displayed
      careerPlanning: [4],
      professionalReadiness: [2, 3], // 62.5 raw
    });

    expect(result.status).toBe('complete');
    if (result.status === 'complete') {
      expect(result.pillars.practicalExperience).toMatchObject({ rawScore: 62.5, displayScore: 62.5 });
      expect(result.overall.rawScore).toBe(86.875);
      expect(result.overall.displayScore).toBe(86.9);
      expect(result.overall.category).toBe('Career Ready');
    }
  });

  it.each([
    [40, 'Developing'],
    [60, 'Progressing'],
    [80, 'Career Ready'],
  ] as const)('assigns the category at %i', (target, category) => {
    // Construct exact threshold scores from the approved pillar weights.
    const scoreSets: Record<number, CriAssessmentInput> = {
      40: { selfAwareness: [3], skillReadiness: [4], practicalExperience: [0], careerPlanning: [0], professionalReadiness: [0] },
      60: { selfAwareness: [4], skillReadiness: [4], practicalExperience: [3], careerPlanning: [0], professionalReadiness: [0] },
      80: { selfAwareness: [4], skillReadiness: [4], practicalExperience: [4], careerPlanning: [3], professionalReadiness: [0] },
    };
    const result = calculateCri(scoreSets[target]);

    expect(result.status).toBe('complete');
    if (result.status === 'complete') {
      expect(result.overall.displayScore).toBe(target);
      expect(result.overall.category).toBe(category);
    }
  });

  it.each([
    [39.9, 'Foundation', 399],
    [59.9, 'Developing', 599],
    [79.9, 'Progressing', 799],
  ] as const)('keeps the score immediately below %s in its lower category', (displayScore, category, levelSum) => {
    const nearBoundary = repeatedLevelSum(250, levelSum);
    const result = calculateCri({
      selfAwareness: nearBoundary,
      skillReadiness: nearBoundary,
      practicalExperience: nearBoundary,
      careerPlanning: nearBoundary,
      professionalReadiness: nearBoundary,
    });

    expect(result.status).toBe('complete');
    if (result.status === 'complete') {
      expect(result.overall.displayScore).toBe(displayScore);
      expect(result.overall.category).toBe(category);
    }
  });

  it('returns the minimum and maximum scores at rubric boundaries', () => {
    const minimum = calculateCri(fullAssessment(0));
    const maximum = calculateCri(fullAssessment(4));

    expect(minimum).toMatchObject({ status: 'complete', overall: { rawScore: 0, displayScore: 0, category: 'Foundation' } });
    expect(maximum).toMatchObject({ status: 'complete', overall: { rawScore: 100, displayScore: 100, category: 'Career Ready' } });
  });

  it('does not produce a final CRI when any required pillar is incomplete', () => {
    const assessment = { ...fullAssessment(3), practicalExperience: [null, 'N/A'] };
    const result = calculateCri(assessment);

    expect(result.status).toBe('incomplete');
    if (result.status === 'incomplete') {
      expect(result.incompletePillars).toEqual(['practicalExperience']);
      expect('overall' in result).toBe(false);
    }
  });

  it('treats omitted pillars and empty responses as incomplete, not zero', () => {
    const result = calculateCri({
      selfAwareness: [2],
      skillReadiness: [],
      practicalExperience: [2],
      careerPlanning: [2],
    });

    expect(result.status).toBe('incomplete');
    if (result.status === 'incomplete') {
      expect(result.incompletePillars).toEqual(['skillReadiness', 'professionalReadiness']);
    }
  });

  it.each([
    ['out of range', 5],
    ['negative', -1],
    ['fractional', 1.5],
    ['string', '3'],
  ])('rejects an invalid response (%s)', (_case, value) => {
    const result = calculateCri({ ...fullAssessment(2), skillReadiness: [value] });
    expect(result.status).toBe('invalid');
  });

  it('rejects malformed pillar values and unknown pillars', () => {
    expect(calculateCri({ ...fullAssessment(2), skillReadiness: null }).status).toBe('invalid');
    expect(calculateCri({ ...fullAssessment(2), unknownPillar: [4] }).status).toBe('invalid');
    expect(calculateCri(null).status).toBe('invalid');
  });

  it('returns deterministic results for the same assessment', () => {
    const assessment = fullAssessment(3);
    expect(calculateCri(assessment)).toEqual(calculateCri(assessment));
  });

  it('requires all five pillars to be present in complete results', () => {
    const result = calculateCri(fullAssessment(2));
    const expectedPillars: CriPillar[] = [
      'selfAwareness', 'skillReadiness', 'practicalExperience', 'careerPlanning', 'professionalReadiness',
    ];

    expect(result.status).toBe('complete');
    if (result.status === 'complete') expect(Object.keys(result.pillars)).toEqual(expectedPillars);
  });
});
