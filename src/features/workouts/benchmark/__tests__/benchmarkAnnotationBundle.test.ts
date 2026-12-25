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

const annotation = (
  annotationId: string,
  annotatorId: string,
  phase: 'INDEPENDENT' | 'ADJUDICATED',
  adjudication?: { sourceAnnotationIds: [string, string]; resolutionCode: 'AGREED' | 'ADJUDICATED'; resolutions: Array<{ finalAttemptId: string | null; sourceAttemptIds: [string | null, string | null]; decision: 'AGREED' | 'ADJUDICATED' | 'REJECTED'; reason?: string }> },
) => ({
  schemaVersion: '1.0',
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
    resolutions: [{ finalAttemptId: 'attempt-001', sourceAttemptIds: ['attempt-001', 'attempt-001'], decision: 'AGREED' }],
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
        resolutions: [{ finalAttemptId: 'attempt-001', sourceAttemptIds: ['attempt-001', 'attempt-001'], decision: 'AGREED' }],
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
        resolutionCode: 'ADJUDICATED',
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
})
