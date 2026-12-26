import { buildComparableBenchmarkReport } from '../comparableBenchmarkReport'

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

const annotation = (
  annotationId: string,
  annotatorId: string,
  phase: 'INDEPENDENT' | 'ADJUDICATED',
  adjudication?: { sourceAnnotationIds: [string, string]; resolutionCode: 'AGREED' | 'ADJUDICATED'; resolutions: Array<{ finalAttemptId: string | null; sourceAttemptIds: [string | null, string | null]; decision: 'AGREED' | 'ADJUDICATED' | 'REJECTED'; reason?: string }> },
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
  attempts: [
    { attemptId: 'attempt-001', timestampMs: 2500, outcome: 'MADE', eventVisible: true },
    { attemptId: 'attempt-002', timestampMs: 7500, outcome: 'MISS', eventVisible: true },
  ],
})

const annotations = [
  annotation('annotation-a-001', 'annotator-a', 'INDEPENDENT'),
  annotation('annotation-b-001', 'annotator-b', 'INDEPENDENT'),
  annotation('annotation-final-001', 'adjudicator-1', 'ADJUDICATED', {
    sourceAnnotationIds: ['annotation-a-001', 'annotation-b-001'],
    resolutionCode: 'AGREED',
    resolutions: [
      { finalAttemptId: 'attempt-001', sourceAttemptIds: ['attempt-001', 'attempt-001'], decision: 'AGREED' },
      { finalAttemptId: 'attempt-002', sourceAttemptIds: ['attempt-002', 'attempt-002'], decision: 'AGREED' },
    ],
  }),
]

const run = {
  runId: 'run-yolo-640-gpu',
  modelName: 'YOLO',
  modelVersion: 'best_640_float16',
  appCommit: 'abc1234',
  delegate: 'android-gpu',
  thresholdProfile: 'pilot-default-v1',
  predictions: [
    { clipId: 'clip-001', eventId: 'event-1', timestampMs: 2600, outcome: 'MADE' as const },
    { clipId: 'clip-001', eventId: 'event-2', timestampMs: 7600, outcome: 'MISS' as const },
  ],
}

describe('buildComparableBenchmarkReport', () => {
  it('creates overall and per-device metrics from adjudicated ground truth', () => {
    const report = buildComparableBenchmarkReport(manifest, annotations, [run])
    expect(report.dataset).toMatchObject({
      totalClips: 1,
      includedClips: 1,
      excludedClips: 0,
      annotatedAttempts: 2,
      visibleAttempts: 2,
    })
    expect(report.runs[0].overall.eventDetection.f1).toBe(1)
    expect(report.runs[0].overall.count.meanAbsoluteError).toBe(0)
    expect(report.runs[0].overall.outcome.accuracy).toBe(1)
    expect(report.runs[0].confidenceIntervals.method).toBe('PERCENTILE_CLUSTER_BOOTSTRAP')
    expect(report.runs[0].confidenceIntervals.intervals.eventF1.estimate).toBe(1)
    expect(report.runs[0].confidenceIntervals.intervals.eventF1.validReplicates).toBe(0)
    expect(report.runs[0].confidenceIntervals.intervals.eventF1.lower).toBeNull()
    expect(report.runs[0].byDevice).toHaveLength(1)
    expect(report.runs[0].byDevice[0].deviceModel).toBe('Samsung Galaxy S21 Ultra')
    expect(report.runs[0].byCaptureFactor).toEqual(expect.arrayContaining([
      expect.objectContaining({ factor: 'lighting', value: 'NORMAL', clipCount: 1 }),
      expect.objectContaining({ factor: 'distance', value: 'KNOWN_STANDARD', clipCount: 1 }),
      expect.objectContaining({ factor: 'cameraAngle', value: 'SIDE', clipCount: 1 }),
      expect.objectContaining({ factor: 'occlusion', value: 'NONE', clipCount: 1 }),
    ]))
  })

  it('does not expose asset references, subject IDs, or annotator IDs', () => {
    const serialized = JSON.stringify(buildComparableBenchmarkReport(manifest, annotations, [run]))
    expect(serialized).not.toContain('private-object-001')
    expect(serialized).not.toContain('subject-001')
    expect(serialized).not.toContain('annotator-a')
    expect(serialized).not.toContain('annotation-final-001')
  })

  it('rejects duplicate run IDs and predictions outside the dataset', () => {
    expect(() => buildComparableBenchmarkReport(manifest, annotations, [run, run]))
      .toThrow('Duplicate runId')
    expect(() => buildComparableBenchmarkReport(manifest, annotations, [{
      ...run,
      predictions: [{ clipId: 'clip-other', eventId: 'event-1', timestampMs: 1000 }],
    }])).toThrow('outside the included dataset')
  })

  it('rejects an empty run list and invalid tolerance', () => {
    expect(() => buildComparableBenchmarkReport(manifest, annotations, []))
      .toThrow('at least one model run')
    expect(() => buildComparableBenchmarkReport(manifest, annotations, [run], -1))
      .toThrow('toleranceMs')
  })

  it('stratifies results by capture conditions for robustness analysis', () => {
    const report = buildComparableBenchmarkReport(manifest, annotations, [run])
    expect(report.runs[0].byCondition).toEqual([expect.objectContaining({
      lighting: 'NORMAL',
      distance: 'KNOWN_STANDARD',
      cameraAngle: 'SIDE',
      occlusion: 'NONE',
      clipCount: 1,
    })])
  })

  it('rejects duplicate event IDs within the same clip and run', () => {
    expect(() => buildComparableBenchmarkReport(manifest, annotations, [{
      ...run,
      predictions: [
        { clipId: 'clip-001', eventId: 'event-1', timestampMs: 2600 },
        { clipId: 'clip-001', eventId: 'event-1', timestampMs: 7600 },
      ],
    }])).toThrow('duplicate eventId')
  })
})
