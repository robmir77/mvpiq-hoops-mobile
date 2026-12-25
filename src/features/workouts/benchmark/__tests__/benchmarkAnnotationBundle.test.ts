import { validateBenchmarkAnnotationBundle } from '../benchmarkAnnotationBundle'

const manifest = {
  schemaVersion: '1.0',
  benchmarkId: 'pilot-free-throw-v1',
  protocolVersion: '1.0',
  exercise: 'FREE_THROW_STANDING',
  createdAt: '2026-12-25T10:00:00Z',
  clips: [{
    clipId: 'clip-001',
    subjectId: 'subject-001',
    assetRef: 'private-object-001',
    consentStatus: 'AUTHORIZED',
    consentEvidenceRef: 'consent-evidence-test-001',
    inclusion: 'IN_SCOPE',
    capture: {
      deviceModel: 'Samsung Galaxy S21 Ultra',
      osVersion: 'Android 15',
      camera: 'REAR',
      width: 1920,
      height: 1080,
      fps: 30,
      orientation: 'LANDSCAPE',
      durationMs: 12000,
    },
    conditions: {
      lighting: 'NORMAL',
      distance: 'KNOWN_STANDARD',
      cameraAngle: 'SIDE',
      occlusion: 'NONE',
    },
    software: {
      appVersion: '1.0.0',
      appCommit: 'abc1234',
      yoloModel: 'best_640_float16',
      moveNetModel: 'movenet_lightning_192_int8',
      delegate: 'android-gpu',
      thresholdProfile: 'pilot-default-v1',
    },
  }],
}

type Resolution = {
  finalAttemptId: string | null
  sourceAttemptIds: [string | null, string | null]
  decision: 'AGREED' | 'ADJUDICATED' | 'REJECTED'
  reason?: string
}

const annotation = (
  annotationId: string,
  annotatorId: string,
  phase: 'INDEPENDENT' | 'ADJUDICATED',
  adjudication?: {
    sourceAnnotationIds: [string, string]
    resolutionCode: 'AGREED' | 'ADJUDICATED'
    resolutions: Resolution[]
  },
) => ({
  schemaVersion: '1.1',
  benchmarkId: 'pilot-free-throw-v1',
  clipId: 'clip-001',
  annotationId,
  annotatorId,
  phase,
  revision: 1,
  createdAt: '2026-12-25T11:00:00Z',
  ...(adjudication ? { adjudication } : {}),
  attempts: [{ attemptId: 'attempt-001', timestampMs: 2500, outcome: 'MADE', eventVisible: true }],
})

const validAnnotations = [
  annotation('annotation-a-001', 'annotator-a', 'INDEPENDENT'),
  annotation('annotation-b-001', 'annotator-b', 'INDEPENDENT'),
  annotation('annotation-final-001', 'adjudicator-1', 'ADJUDICATED', {
    sourceAnnotationIds: ['annotation-a-001', 'annotation-b-001'],
    resolutionCode: 'AGREED',
    resolutions: [{
      finalAttemptId: 'attempt-001',
      sourceAttemptIds: ['attempt-001', 'attempt-001'],
      decision: 'AGREED',
    }],
  }),
]

describe('validateBenchmarkAnnotationBundle', () => {
  it('accepts two independent annotators and a final adjudication referencing both', () => {
    const result = validateBenchmarkAnnotationBundle(manifest, validAnnotations)
    expect(result.clips).toHaveLength(1)
    expect(result.clips[0].independentAnnotations).toHaveLength(2)
    expect(result.clips[0].adjudicatedAnnotation.annotationId).toBe('annotation-final-001')
  })

  it('rejects missing independent annotations or adjudication', () => {
    expect(() => validateBenchmarkAnnotationBundle(manifest, validAnnotations.slice(0, 2)))
      .toThrow('exactly one adjudicated annotation')
    expect(() => validateBenchmarkAnnotationBundle(manifest, validAnnotations.slice(1)))
      .toThrow('exactly two independent annotations')
  })

  it('rejects the same annotator being used for both independent records', () => {
    const sameAnnotator = [
      validAnnotations[0],
      { ...validAnnotations[1], annotatorId: 'annotator-a' },
      validAnnotations[2],
    ]
    expect(() => validateBenchmarkAnnotationBundle(manifest, sameAnnotator))
      .toThrow('distinct annotators')
  })

  it('rejects adjudication that references different source records', () => {
    const mismatched = [
      validAnnotations[0],
      validAnnotations[1],
      annotation('annotation-final-001', 'adjudicator-1', 'ADJUDICATED', {
        sourceAnnotationIds: ['annotation-a-001', 'annotation-other'],
        resolutionCode: 'ADJUDICATED',
        resolutions: [{
          finalAttemptId: 'attempt-001',
          sourceAttemptIds: ['attempt-001', 'attempt-001'],
          decision: 'AGREED',
        }],
      }),
    ]
    expect(() => validateBenchmarkAnnotationBundle(manifest, mismatched))
      .toThrow('must reference the two independent annotations')
  })

  it('requires an adjudicator distinct from both independent annotators', () => {
    const sameAdjudicator = [
      validAnnotations[0],
      validAnnotations[1],
      annotation('annotation-final-001', 'annotator-a', 'ADJUDICATED', {
        sourceAnnotationIds: ['annotation-a-001', 'annotation-b-001'],
        resolutionCode: 'AGREED',
        resolutions: [{
          finalAttemptId: 'attempt-001',
          sourceAttemptIds: ['attempt-001', 'attempt-001'],
          decision: 'AGREED',
        }],
      }),
    ]
    expect(() => validateBenchmarkAnnotationBundle(manifest, sameAdjudicator))
      .toThrow('adjudicator must be distinct')
  })

  it('rejects duplicate annotation IDs and annotations outside the manifest', () => {
    expect(() => validateBenchmarkAnnotationBundle(manifest, [
      validAnnotations[0], validAnnotations[0], validAnnotations[2],
    ])).toThrow('Duplicate annotationId')
    expect(() => validateBenchmarkAnnotationBundle(manifest, [
      { ...validAnnotations[0], clipId: 'clip-missing' },
      validAnnotations[1],
      validAnnotations[2],
    ])).toThrow('clipId is not present')
  })

  it('rejects AGREED when source outcomes differ', () => {
    const disagreement = [
      validAnnotations[0],
      { ...validAnnotations[1], attempts: [{ ...validAnnotations[1].attempts[0], outcome: 'MISS' }] },
      validAnnotations[2],
    ]
    expect(() => validateBenchmarkAnnotationBundle(manifest, disagreement))
      .toThrow('AGREED resolution must have matching outcomes, visibility and timestamps within the proposed tolerance')
  })


  it('accepts AGREED source timestamps at the inclusive proposed tolerance boundary', () => {
    const sourceB = {
      ...validAnnotations[1],
      attempts: [{ ...validAnnotations[1].attempts[0], timestampMs: 3500 }],
    }
    expect(validateBenchmarkAnnotationBundle(manifest, [
      validAnnotations[0], sourceB, validAnnotations[2],
    ]).clips).toHaveLength(1)
  })

  it('rejects AGREED source timestamps beyond the proposed tolerance', () => {
    const sourceB = {
      ...validAnnotations[1],
      attempts: [{ ...validAnnotations[1].attempts[0], timestampMs: 3501 }],
    }
    expect(() => validateBenchmarkAnnotationBundle(manifest, [
      validAnnotations[0], sourceB, validAnnotations[2],
    ])).toThrow('timestamps within the proposed tolerance')
  })

  it('rejects an AGREED final timestamp outside tolerance of either source', () => {
    const final = {
      ...validAnnotations[2],
      attempts: [{ ...validAnnotations[2].attempts[0], timestampMs: 5001 }],
    }
    expect(() => validateBenchmarkAnnotationBundle(manifest, [
      validAnnotations[0], validAnnotations[1], final,
    ])).toThrow('timestamps within the proposed tolerance')
  })

  it('allows the same local attempt ID in separate annotation files', () => {
    expect(validateBenchmarkAnnotationBundle(manifest, validAnnotations).clips).toHaveLength(1)
  })

  it('requires every source and final attempt to be represented exactly once', () => {
    const missingSource = [
      validAnnotations[0],
      { ...validAnnotations[1], attempts: [] },
      validAnnotations[2],
    ]
    expect(() => validateBenchmarkAnnotationBundle(manifest, missingSource))
      .toThrow('unknown or repeated attempt from source B')

    const missingFinal = [
      validAnnotations[0],
      validAnnotations[1],
      { ...validAnnotations[2], attempts: [] },
    ]
    expect(() => validateBenchmarkAnnotationBundle(manifest, missingFinal))
      .toThrow('unknown or repeated final attempt')
  })

  it('requires a reason and explicit decision for adjudicated events', () => {
    const adjudicated = {
      ...validAnnotations[2],
      adjudication: {
        ...validAnnotations[2].adjudication!,
        resolutionCode: 'ADJUDICATED' as const,
        resolutions: [{
          finalAttemptId: 'attempt-001',
          sourceAttemptIds: ['attempt-001', 'attempt-001'] as [string, string],
          decision: 'ADJUDICATED' as const,
          reason: 'Annotators disagree on the shot outcome.',
        }],
      },
    }
    expect(validateBenchmarkAnnotationBundle(manifest, [
      validAnnotations[0], validAnnotations[1], adjudicated,
    ]).clips).toHaveLength(1)

    const noReason = {
      ...adjudicated,
      adjudication: {
        ...adjudicated.adjudication,
        resolutions: [{ ...adjudicated.adjudication.resolutions[0], reason: 'short' }],
      },
    }
    expect(() => validateBenchmarkAnnotationBundle(manifest, [
      validAnnotations[0], validAnnotations[1], noReason,
    ])).toThrow('reason of at least 10 characters')
  })

  it('records a rejected source attempt without adding it to final ground truth', () => {
    const sourceA = validAnnotations[0]
    const sourceB = {
      ...validAnnotations[1],
      attempts: [
        validAnnotations[1].attempts[0],
        { attemptId: 'attempt-extra', timestampMs: 9000, outcome: 'MISS', eventVisible: true },
      ],
    }
    const final = {
      ...validAnnotations[2],
      adjudication: {
        ...validAnnotations[2].adjudication!,
        resolutionCode: 'ADJUDICATED' as const,
        resolutions: [
          {
            finalAttemptId: 'attempt-001',
            sourceAttemptIds: ['attempt-001', 'attempt-001'] as [string, string],
            decision: 'AGREED' as const,
          },
          {
            finalAttemptId: null,
            sourceAttemptIds: [null, 'attempt-extra'] as [null, string],
            decision: 'REJECTED' as const,
            reason: 'Duplicate motion, not a separate shot.',
          },
        ],
      },
    }
    expect(validateBenchmarkAnnotationBundle(manifest, [sourceA, sourceB, final]).clips).toHaveLength(1)
  })

  it('keeps source A/B semantics stable when input files are reordered', () => {
    const forward = validateBenchmarkAnnotationBundle(manifest, validAnnotations)
    const reversed = validateBenchmarkAnnotationBundle(manifest, [...validAnnotations].reverse())
    expect(reversed.clips[0].independentAnnotations.map((item) => item.annotationId))
      .toEqual(forward.clips[0].independentAnnotations.map((item) => item.annotationId))
  })

  it('requires an AGREED final attempt to preserve the agreed source outcome', () => {
    const alteredFinal = {
      ...validAnnotations[2],
      attempts: [{ ...validAnnotations[2].attempts[0], outcome: 'MISS' }],
    }
    expect(() => validateBenchmarkAnnotationBundle(manifest, [
      validAnnotations[0], validAnnotations[1], alteredFinal,
    ])).toThrow('AGREED resolution must have matching outcomes, visibility and timestamps within the proposed tolerance')
  })

  it('allows a newly identified final event only with an adjudicator reason', () => {
    const final = {
      ...validAnnotations[2],
      attempts: [
        validAnnotations[2].attempts[0],
        { attemptId: 'attempt-new', timestampMs: 6000, outcome: 'MISS', eventVisible: true },
      ],
      adjudication: {
        ...validAnnotations[2].adjudication!,
        resolutionCode: 'ADJUDICATED' as const,
        resolutions: [
          {
            finalAttemptId: 'attempt-001',
            sourceAttemptIds: ['attempt-001', 'attempt-001'] as [string, string],
            decision: 'AGREED' as const,
          },
          {
            finalAttemptId: 'attempt-new',
            sourceAttemptIds: [null, null] as [null, null],
            decision: 'ADJUDICATED' as const,
            reason: 'Adjudicator identified a missed attempt after reviewing the clip.',
          },
        ],
      },
    }
    expect(validateBenchmarkAnnotationBundle(manifest, [
      validAnnotations[0], validAnnotations[1], final,
    ]).clips).toHaveLength(1)
  })
})
