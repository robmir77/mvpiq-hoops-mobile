import {
  createBenchmarkCampaignPlan,
  validateBenchmarkCampaignResults,
} from '../benchmarkCampaign'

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

const configurations = [
  {
    configurationId: 'yolo-640',
    modelName: 'YOLO',
    modelVersion: 'best_640_float16',
    appCommit: 'abc1234',
    delegate: 'android-gpu',
    thresholdProfile: 'pilot-default-v1',
  },
  {
    configurationId: 'yolo-384',
    modelName: 'YOLO',
    modelVersion: 'best_384_float16',
    appCommit: 'abc1234',
    delegate: 'android-gpu',
    thresholdProfile: 'pilot-default-v1',
  },
]

const plan = createBenchmarkCampaignPlan(manifest, 'campaign-pilot-001', configurations, 2)

const result = (runId: string, modelVersion: string) => ({
  runId,
  modelName: 'YOLO',
  modelVersion,
  appCommit: 'abc1234',
  delegate: 'android-gpu',
  thresholdProfile: 'pilot-default-v1',
  predictions: [{ clipId: 'clip-001', eventId: 'event-1', timestampMs: 2500 }],
})

describe('benchmark campaign planning', () => {
  it('creates a deterministic configuration x repetition matrix on the same clip set', () => {
    expect(plan.clipIds).toEqual(['clip-001'])
    expect(plan.plannedRuns.map((run) => run.runId)).toEqual([
      'campaign-pilot-001-yolo-640-r1',
      'campaign-pilot-001-yolo-640-r2',
      'campaign-pilot-001-yolo-384-r1',
      'campaign-pilot-001-yolo-384-r2',
    ])
  })

  it('accepts a complete set of results with unchanged run metadata', () => {
    const results = [
      result('campaign-pilot-001-yolo-640-r1', 'best_640_float16'),
      result('campaign-pilot-001-yolo-640-r2', 'best_640_float16'),
      result('campaign-pilot-001-yolo-384-r1', 'best_384_float16'),
      result('campaign-pilot-001-yolo-384-r2', 'best_384_float16'),
    ]
    expect(validateBenchmarkCampaignResults(plan, results)).toHaveLength(4)
  })

  it('rejects missing, duplicate, unexpected, or metadata-drifted results', () => {
    const first = result('campaign-pilot-001-yolo-640-r1', 'best_640_float16')
    expect(() => validateBenchmarkCampaignResults(plan, [first])).toThrow('exactly one result')
    expect(() => validateBenchmarkCampaignResults(plan, [
      first, first,
      result('campaign-pilot-001-yolo-384-r1', 'best_384_float16'),
      result('campaign-pilot-001-yolo-384-r2', 'best_384_float16'),
    ])).toThrow('Duplicate campaign result')
    expect(() => validateBenchmarkCampaignResults(plan, [
      result('not-planned', 'best_640_float16'),
      result('campaign-pilot-001-yolo-640-r2', 'best_640_float16'),
      result('campaign-pilot-001-yolo-384-r1', 'best_384_float16'),
      result('campaign-pilot-001-yolo-384-r2', 'best_384_float16'),
    ])).toThrow('Unexpected campaign run')
    expect(() => validateBenchmarkCampaignResults(plan, [
      result('campaign-pilot-001-yolo-640-r1', 'wrong-model'),
      result('campaign-pilot-001-yolo-640-r2', 'best_640_float16'),
      result('campaign-pilot-001-yolo-384-r1', 'best_384_float16'),
      result('campaign-pilot-001-yolo-384-r2', 'best_384_float16'),
    ])).toThrow('metadata mismatch')
  })

  it('rejects predictions outside the fixed campaign dataset and duplicate event IDs', () => {
    const results = [
      result('campaign-pilot-001-yolo-640-r1', 'best_640_float16'),
      result('campaign-pilot-001-yolo-640-r2', 'best_640_float16'),
      result('campaign-pilot-001-yolo-384-r1', 'best_384_float16'),
      result('campaign-pilot-001-yolo-384-r2', 'best_384_float16'),
    ]
    results[0].predictions = [{ clipId: 'clip-outside', eventId: 'event-1', timestampMs: 1 }]
    expect(() => validateBenchmarkCampaignResults(plan, results)).toThrow('outside the campaign dataset')
    results[0].predictions = [
      { clipId: 'clip-001', eventId: 'event-1', timestampMs: 1 },
      { clipId: 'clip-001', eventId: 'event-1', timestampMs: 2 },
    ]
    expect(() => validateBenchmarkCampaignResults(plan, results)).toThrow('duplicate eventId')
  })

  it('returns accepted campaign results in canonical planned order', () => {
    const results = [
      result('campaign-pilot-001-yolo-384-r2', 'best_384_float16'),
      result('campaign-pilot-001-yolo-640-r1', 'best_640_float16'),
      result('campaign-pilot-001-yolo-384-r1', 'best_384_float16'),
      result('campaign-pilot-001-yolo-640-r2', 'best_640_float16'),
    ]
    expect(validateBenchmarkCampaignResults(plan, results).map((item) => item.runId))
      .toEqual(plan.plannedRuns.map((item) => item.runId))
  })

  it('requires at least two repetitions and unique configurations', () => {
    expect(() => createBenchmarkCampaignPlan(manifest, 'campaign-pilot-001', configurations, 1))
      .toThrow('repetitions')
    expect(() => createBenchmarkCampaignPlan(manifest, 'campaign-pilot-001', [configurations[0], configurations[0]]))
      .toThrow('Duplicate configurationId')
  })
})
