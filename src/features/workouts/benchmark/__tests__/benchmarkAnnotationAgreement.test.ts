import {
  ANNOTATION_TIME_SENSITIVITY_MS,
  buildAnnotationAgreementReport,
} from '../benchmarkAnnotationAgreement'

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

const sourceA = {
  schemaVersion: '1.1',
  benchmarkId: 'pilot-free-throw-v1',
  clipId: 'clip-001',
  annotationId: 'annotation-a-001',
  annotatorId: 'annotator-a',
  phase: 'INDEPENDENT',
  revision: 1,
  createdAt: '2026-12-25T11:00:00Z',
  attempts: [
    { attemptId: 'a-shot-1', timestampMs: 2000, outcome: 'MADE', eventVisible: true },
    { attemptId: 'a-shot-2', timestampMs: 8000, outcome: 'MISS', eventVisible: true },
  ],
}

const sourceB = {
  schemaVersion: '1.1',
  benchmarkId: 'pilot-free-throw-v1',
  clipId: 'clip-001',
  annotationId: 'annotation-b-001',
  annotatorId: 'annotator-b',
  phase: 'INDEPENDENT',
  revision: 1,
  createdAt: '2026-12-25T11:00:00Z',
  attempts: [
    { attemptId: 'b-shot-1', timestampMs: 2250, outcome: 'MADE', eventVisible: true },
    { attemptId: 'b-shot-2', timestampMs: 9500, outcome: 'AIRBALL', eventVisible: true },
    { attemptId: 'b-extra', timestampMs: 11000, outcome: 'UNCERTAIN', eventVisible: false },
  ],
}

const adjudicated = {
  schemaVersion: '1.1',
  benchmarkId: 'pilot-free-throw-v1',
  clipId: 'clip-001',
  annotationId: 'annotation-final-001',
  annotatorId: 'adjudicator-1',
  phase: 'ADJUDICATED',
  revision: 1,
  createdAt: '2026-12-25T12:00:00Z',
  attempts: [
    { attemptId: 'final-shot-1', timestampMs: 2100, outcome: 'MADE', eventVisible: true },
    { attemptId: 'final-shot-2', timestampMs: 8800, outcome: 'MISS', eventVisible: true },
  ],
  adjudication: {
    sourceAnnotationIds: ['annotation-a-001', 'annotation-b-001'],
    resolutionCode: 'ADJUDICATED',
    resolutions: [
      {
        finalAttemptId: 'final-shot-1',
        sourceAttemptIds: ['a-shot-1', 'b-shot-1'],
        decision: 'AGREED',
      },
      {
        finalAttemptId: 'final-shot-2',
        sourceAttemptIds: ['a-shot-2', 'b-shot-2'],
        decision: 'ADJUDICATED',
        reason: 'Annotators disagree on the outcome and timing.',
      },
      {
        finalAttemptId: null,
        sourceAttemptIds: [null, 'b-extra'],
        decision: 'REJECTED',
        reason: 'The source event is not a confirmed shot attempt.',
      },
    ],
  },
}

describe('buildAnnotationAgreementReport', () => {
  it('reports source count, unmatched events, timing distribution and threshold sensitivity', () => {
    const report = buildAnnotationAgreementReport(manifest, [sourceA, sourceB, adjudicated])

    expect(report.clipCount).toBe(1)
    expect(report.aggregate.sourceAAttemptCount).toBe(2)
    expect(report.aggregate.sourceBAttemptCount).toBe(3)
    expect(report.aggregate.absoluteCountDifferenceSum).toBe(1)
    expect(report.aggregate.pairedAttemptCount).toBe(2)
    expect(report.aggregate.unmatchedSourceACount).toBe(0)
    expect(report.aggregate.unmatchedSourceBCount).toBe(1)
    expect(report.aggregate.timing).toEqual({
      medianMs: 250,
      p90Ms: 1500,
      p95Ms: 1500,
      maxMs: 1500,
    })
    expect(report.aggregate.outcomeAgreementRate).toBe(0.5)
    expect(report.aggregate.visibilityAgreementRate).toBe(1)
    expect(report.aggregate.temporalSensitivity).toEqual(
      ANNOTATION_TIME_SENSITIVITY_MS.map((toleranceMs) => ({
        toleranceMs,
        pairsWithinTolerance: toleranceMs < 250 ? 0 : toleranceMs < 1500 ? 1 : 2,
        agreementRate: toleranceMs < 250 ? 0 : toleranceMs < 1500 ? 0.5 : 1,
      })),
    )
  })

  it('returns null agreement and timing statistics when no source events are paired', () => {
    const onlySourceA = {
      ...sourceA,
      attempts: [sourceA.attempts[0]],
    }
    const emptySourceB = { ...sourceB, attempts: [] }
    const rejected = {
      ...adjudicated,
      attempts: [],
      adjudication: {
        ...adjudicated.adjudication,
        resolutionCode: 'ADJUDICATED' as const,
        resolutions: [{
          finalAttemptId: null,
          sourceAttemptIds: ['a-shot-1', null] as [string, null],
          decision: 'REJECTED' as const,
          reason: 'No matching event in source B.',
        }],
      },
    }
    const report = buildAnnotationAgreementReport(manifest, [onlySourceA, emptySourceB, rejected])

    expect(report.aggregate.pairedAttemptCount).toBe(0)
    expect(report.aggregate.timing.medianMs).toBeNull()
    expect(report.aggregate.timing.p95Ms).toBeNull()
    expect(report.aggregate.outcomeAgreementRate).toBeNull()
    expect(report.aggregate.visibilityAgreementRate).toBeNull()
    expect(report.aggregate.temporalSensitivity.every((item) => item.agreementRate === null)).toBe(true)
  })

  it('rejects a bundle that lacks explicit adjudicator mappings', () => {
    const invalid = {
      ...adjudicated,
      adjudication: { ...adjudicated.adjudication, resolutions: [] },
    }
    expect(() => buildAnnotationAgreementReport(manifest, [sourceA, sourceB, invalid]))
      .toThrow('must account for every source attempt')
  })
})
