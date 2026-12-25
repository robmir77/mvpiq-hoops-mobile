import {
  parseAdjudicatedGroundTruth,
  validateBenchmarkManifest,
  validateHumanAnnotation,
} from '../benchmarkDataset'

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
    consentEvidenceRef: 'consent-ref-001',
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

const adjudicated = {
  schemaVersion: '1.1',
  benchmarkId: 'pilot-free-throw-v1',
  clipId: 'clip-001',
  annotationId: 'annotation-final-001',
  annotatorId: 'adjudicator-001',
  phase: 'ADJUDICATED',
  revision: 1,
  createdAt: '2026-12-25T11:00:00Z',
  adjudication: {
    sourceAnnotationIds: ['annotation-a-001', 'annotation-b-001'],
    resolutionCode: 'ADJUDICATED',
    resolutions: [
      { finalAttemptId: 'attempt-001', sourceAttemptIds: ['source-attempt-a1', 'source-attempt-b1'], decision: 'AGREED' },
      { finalAttemptId: 'attempt-002', sourceAttemptIds: ['source-attempt-a2', 'source-attempt-b2'], decision: 'ADJUDICATED', reason: 'Visibility unclear; retain as uncertain.' },
    ],
  },
  attempts: [
    { attemptId: 'attempt-001', timestampMs: 2500, outcome: 'MADE', eventVisible: true },
    { attemptId: 'attempt-002', timestampMs: 8000, outcome: 'UNCERTAIN', eventVisible: false },
  ],
}

describe('benchmark dataset contract', () => {
  it('validates a manifest and rejects duplicate clip IDs', () => {
    expect(validateBenchmarkManifest(manifest).clips).toHaveLength(1)
    expect(() => validateBenchmarkManifest({
      ...manifest,
      clips: [manifest.clips[0], manifest.clips[0]],
    })).toThrow('Duplicate clipId')
  })

  it('rejects calendar dates that JavaScript would otherwise normalize', () => {
    expect(() => validateBenchmarkManifest({
      ...manifest,
      createdAt: '2026-02-31T10:00:00Z',
    })).toThrow('valid calendar datetime')
  })

  it('requires explicit consent and private asset references', () => {
    expect(() => validateBenchmarkManifest({
      ...manifest,
      clips: [{ ...manifest.clips[0], consentStatus: 'UNKNOWN' }],
    })).toThrow('consentStatus has an unsupported value')
    expect(() => validateBenchmarkManifest({
      ...manifest,
      clips: [{ ...manifest.clips[0], assetRef: 'https://example.test/video.mp4' }],
    })).toThrow('private storage reference')
  })

  it('requires a pseudonymous consent evidence reference for every authorized clip', () => {
    expect(() => validateBenchmarkManifest({
      ...manifest,
      clips: [{ ...manifest.clips[0], consentEvidenceRef: undefined }],
    })).toThrow('consentEvidenceRef is required')
    expect(() => validateBenchmarkManifest({
      ...manifest,
      clips: [{ ...manifest.clips[0], consentEvidenceRef: 'parent@example.com' }],
    })).toThrow('pseudonymous identifier')
  })


  it('rejects legacy annotation schema 1.0 after the adjudication contract change', () => {
    expect(() => validateHumanAnnotation({ ...adjudicated, schemaVersion: '1.0' }, 12000))
      .toThrow('Unsupported annotation schemaVersion')
  })

  it('validates annotation timestamps against the clip duration', () => {
    expect(validateHumanAnnotation(adjudicated, 12000).attempts).toHaveLength(2)
    expect(() => validateHumanAnnotation({
      ...adjudicated,
      attempts: [{ ...adjudicated.attempts[0], timestampMs: 12001 }],
    }, 12000)).toThrow('exceeds clip duration')
  })

  it('requires annotation revision to be a positive integer', () => {
    expect(() => validateHumanAnnotation({ ...adjudicated, revision: 1.5 }, 12000))
      .toThrow('revision must be an integer')
    expect(() => validateHumanAnnotation({ ...adjudicated, revision: 0 }, 12000))
      .toThrow('revision must be a finite number')
  })

  it('requires adjudication metadata for final annotations', () => {
    expect(() => validateHumanAnnotation({
      ...adjudicated,
      adjudication: undefined,
    }, 12000)).toThrow('exactly two sourceAnnotationIds')
  })

  it('rejects non-visible events with a definitive outcome', () => {
    expect(() => validateHumanAnnotation({
      ...adjudicated,
      attempts: [{ ...adjudicated.attempts[0], eventVisible: false, outcome: 'MADE' }],
    }, 12000)).toThrow('must be UNCERTAIN')
  })

  it('converts only adjudicated annotations from in-scope clips into evaluator input', () => {
    expect(parseAdjudicatedGroundTruth(manifest, adjudicated)).toEqual([
      {
        clipId: 'clip-001',
        attemptId: 'attempt-001',
        timestampMs: 2500,
        outcome: 'MADE',
        eventVisible: true,
      },
      {
        clipId: 'clip-001',
        attemptId: 'attempt-002',
        timestampMs: 8000,
        outcome: 'UNCERTAIN',
        eventVisible: false,
      },
    ])
    expect(() => parseAdjudicatedGroundTruth(manifest, {
      ...adjudicated,
      phase: 'INDEPENDENT',
      adjudication: undefined,
    })).toThrow('Only adjudicated annotations')
  })

  it('rejects annotations for excluded clips', () => {
    const excluded = {
      ...manifest,
      clips: [{ ...manifest.clips[0], inclusion: 'EXCLUDED', exclusionReason: 'PROTOCOL_DEVIATION' }],
    }
    expect(() => parseAdjudicatedGroundTruth(excluded, adjudicated)).toThrow('excluded clips')
  })
})
