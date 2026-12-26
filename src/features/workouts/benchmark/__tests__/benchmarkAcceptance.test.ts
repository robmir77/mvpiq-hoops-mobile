import { evaluateBenchmarkAcceptance, PROPOSED_FREE_THROW_ACCEPTANCE_PROFILE } from '../benchmarkAcceptance'
import { buildShotBenchmarkConfidenceIntervals } from '../benchmarkConfidenceIntervals'

const metric = (overrides: Partial<any> = {}) => ({
  toleranceMs: 1000,
  eventDetection: { truePositives: 100, falsePositives: 5, falseNegatives: 4, precision: 100 / 105, recall: 100 / 104, f1: 0.95, ...overrides.eventDetection },
  count: { meanAbsoluteError: 0.1, clips: [], ...overrides.count },
  outcome: { samples: 80, accuracy: 0.9, macroF1: 0.88, confusionMatrix: {}, ...overrides.outcome },
})
const deviceMetric = (overrides: Partial<any> = {}) => metric({
  count: { meanAbsoluteError: 0.1, clips: Array.from({ length: 20 }, (_, index) => ({
    clipId: `clip-${index}`, groundTruthCount: 2, predictedCount: 2, truePositives: 2,
    falsePositives: 0, falseNegatives: 0, absoluteCountError: 0, matches: [],
  })) },
  ...overrides,
})
const comparative = (overrides: Partial<any> = {}) => ({
  schemaVersion: '1.0' as const,
  benchmarkId: 'benchmark-pilot-1',
  protocolVersion: '1.0',
  exercise: 'FREE_THROW_STANDING',
  dataset: {
    totalClips: 40, includedClips: 40, excludedClips: 0,
    annotatedAttempts: 120, visibleAttempts: 110,
    devices: [{ deviceModel: 'Device A', osVersion: 'OS 1', clipCount: 20 },
      { deviceModel: 'Device B', osVersion: 'OS 2', clipCount: 20 }],
    ...overrides.dataset,
  },
  toleranceMs: 1000,
  runs: ['run-1', 'run-2', 'run-3'].map((runId) => ({ confidenceIntervals: buildShotBenchmarkConfidenceIntervals(metric()), run: { runId, modelName: 'YOLO', modelVersion: 'v1', appCommit: 'abc1234',
    delegate: 'gpu', thresholdProfile: 'p1' }, overall: metric(), byDevice: [
      { deviceModel: 'Device A', osVersion: 'OS 1', clipCount: 20, metrics: deviceMetric() },
      { deviceModel: 'Device B', osVersion: 'OS 2', clipCount: 20, metrics: deviceMetric() },
    ], byCaptureFactor: (['lighting', 'distance', 'cameraAngle', 'occlusion'] as const).map((factor) => ({ factor, value: 'NORMAL', clipCount: 10, metrics: deviceMetric() })), byCondition: [] })),
})
const repeatability = (overrides: Partial<any> = {}) => ({
  schemaVersion: '1.0' as const,
  campaignId: 'campaign-1',
  benchmarkId: overrides.benchmarkId ?? 'benchmark-pilot-1',
  toleranceMs: overrides.toleranceMs ?? 1000,
  configurations: [{
    configurationId: 'config-1', modelName: 'YOLO', modelVersion: 'v1', delegate: 'gpu',
    thresholdProfile: 'p1', repetitions: 3, baselineRunId: 'run-1',
    comparisons: [
      { runId: 'run-2', repetition: 2, clipCount: 40, clipsWithEqualCount: 39,
        countAgreementRate: 0.975, meanAbsoluteCountDelta: 0.1, matchedEvents: 100,
        unmatchedBaselineEvents: 2, unmatchedComparedEvents: 2,
        meanAbsoluteTimestampDriftMs: 100, outcomeComparableSamples: 40, outcomeAgreementRate: 0.95 },
      { runId: 'run-3', repetition: 3, clipCount: 40, clipsWithEqualCount: 39,
        countAgreementRate: 0.975, meanAbsoluteCountDelta: 0.1, matchedEvents: 100,
        unmatchedBaselineEvents: 2, unmatchedComparedEvents: 2,
        meanAbsoluteTimestampDriftMs: 120, outcomeComparableSamples: 40, outcomeAgreementRate: 0.95 },
    ],
    ...overrides.configuration,
  }],
})

describe('evaluateBenchmarkAcceptance', () => {
  it('returns a provisional pass only when sample and every candidate gate pass', () => {
    const result = evaluateBenchmarkAcceptance(comparative(), repeatability())
    expect(result.decision).toBe('PROVISIONAL_PASS')
    expect(result.profile.maturity).toBe('PROPOSED')
    expect(result.datasetAdequacy.status).toBe('PASS')
    expect(result.deviceCoverage.status).toBe('PASS')
    expect(result.devices).toHaveLength(6)
    expect(result.captureConditionCoverage.status).toBe('PASS')
    expect(result.captureConditions).toHaveLength(12)
    expect(result.devices.every((device) => device.decision === 'PROVISIONAL_PASS')).toBe(true)
    expect(result.runs[0].eventF1.status).toBe('PASS')
    expect(result.repeatability[0].decision).toBe('PROVISIONAL_PASS')
    expect(result.disclaimer).toContain('PROVISIONAL ONLY')
  })

  it('does not score model quality when the dataset is too small', () => {
    const result = evaluateBenchmarkAcceptance(comparative({
      dataset: { totalClips: 4, includedClips: 4, excludedClips: 0, annotatedAttempts: 8,
        visibleAttempts: 6, devices: [{ deviceModel: 'Device A', osVersion: 'OS 1', clipCount: 4 }] },
    }), repeatability())
    expect(result.decision).toBe('INSUFFICIENT_SAMPLE')
    expect(result.runs[0].eventF1.status).toBe('INSUFFICIENT_SAMPLE')
    expect(result.datasetAdequacy.status).toBe('INSUFFICIENT_SAMPLE')
    expect(result.deviceCoverage.status).toBe('INSUFFICIENT_SAMPLE')
  })

  it('fails a candidate quality gate when a metric is below threshold', () => {
    const report = comparative()
    report.runs[0].overall = metric({ eventDetection: { f1: 0.7 } })
    const result = evaluateBenchmarkAcceptance(report, repeatability())
    expect(result.runs[0].eventF1.status).toBe('FAIL')
    expect(result.decision).toBe('PROVISIONAL_FAIL')
  })

  it('fails a capture-condition stratum even when aggregate metrics pass', () => {
    const report = comparative()
    report.runs[0].byCaptureFactor[0].metrics = deviceMetric({
      eventDetection: { precision: 0.6, recall: 0.6, f1: 0.6 },
    })
    const result = evaluateBenchmarkAcceptance(report, repeatability())
    expect(result.runs[0].eventF1.status).toBe('PASS')
    expect(result.captureConditions[0].eventF1.status).toBe('FAIL')
    expect(result.decision).toBe('PROVISIONAL_FAIL')
  })

  it('marks under-sampled capture strata insufficient and blocks provisional pass', () => {
    const report = comparative()
    report.runs[0].byCaptureFactor[0].clipCount = 2
    const result = evaluateBenchmarkAcceptance(report, repeatability())
    expect(result.captureConditions[0].eventF1.status).toBe('INSUFFICIENT_SAMPLE')
    expect(result.captureConditionCoverage.status).toBe('INSUFFICIENT_SAMPLE')
    expect(result.decision).toBe('INSUFFICIENT_SAMPLE')
  })

  it('does not pass repeatability with only two repetitions', () => {
    const report = comparative()
    report.runs = report.runs.slice(0, 2)
    const result = evaluateBenchmarkAcceptance(report, repeatability({
      configuration: { repetitions: 2, comparisons: repeatability().configurations[0].comparisons.slice(0, 1) },
    }))
    expect(result.repeatability[0].countAgreement.status).toBe('INSUFFICIENT_SAMPLE')
    expect(result.repeatability[0].decision).toBe('INSUFFICIENT_SAMPLE')
  })


  it('fails the device-specific gate even when aggregate metrics pass', () => {
    const report = comparative()
    report.runs[0].byDevice[1].metrics = deviceMetric({
      eventDetection: { precision: 0.7, recall: 0.7, f1: 0.7 },
    })
    const result = evaluateBenchmarkAcceptance(report, repeatability())
    expect(result.runs[0].eventF1.status).toBe('PASS')
    expect(result.devices.find((device) => device.deviceModel === 'Device B')?.eventF1.status).toBe('FAIL')
    expect(result.decision).toBe('PROVISIONAL_FAIL')
  })

  it('does not count a device toward coverage without its minimum sample', () => {
    const report = comparative()
    report.runs[0].byDevice[1].clipCount = 2
    const result = evaluateBenchmarkAcceptance(report, repeatability())
    expect(result.deviceCoverage.status).toBe('FAIL')
    expect(result.devices.find((device) => device.deviceModel === 'Device B')?.decision).toBe('INSUFFICIENT_SAMPLE')
  })

  it('keeps the proposed profile immutable and snapshots custom profiles in each evaluation', () => {
    expect(Object.isFrozen(PROPOSED_FREE_THROW_ACCEPTANCE_PROFILE)).toBe(true)
    const customProfile = { ...PROPOSED_FREE_THROW_ACCEPTANCE_PROFILE }
    const result = evaluateBenchmarkAcceptance(comparative(), repeatability(), customProfile)
    customProfile.eventF1Min = 0.99
    expect(result.profile.eventF1Min).toBe(0.9)
    expect(Object.isFrozen(result.profile)).toBe(true)
  })


  it('rejects a partial comparative report even when repeatability covers a complete campaign', () => {
    const report = comparative()
    report.runs = report.runs.slice(0, 1)
    expect(() => evaluateBenchmarkAcceptance(report, repeatability()))
      .toThrow('comparative report must contain exactly the runs covered by repeatability report')
  })

  it('rejects duplicate run references and configuration metadata drift', () => {
    const duplicate = repeatability()
    duplicate.configurations[0].comparisons[0].runId = 'run-1'
    expect(() => evaluateBenchmarkAcceptance(comparative(), duplicate))
      .toThrow('Duplicate runId in repeatability report')

    const mismatch = repeatability()
    mismatch.configurations[0].modelVersion = 'v2'
    expect(() => evaluateBenchmarkAcceptance(comparative(), mismatch))
      .toThrow('repeatability configuration metadata mismatch')
  })

  it('rejects mismatched reports and invalid profile sample minimums', () => {
    expect(() => evaluateBenchmarkAcceptance(comparative(), repeatability({ benchmarkId: 'other' })))
      .toThrow('benchmarkId mismatch')
    expect(() => evaluateBenchmarkAcceptance(comparative(), repeatability(), {
      ...PROPOSED_FREE_THROW_ACCEPTANCE_PROFILE, minimumRepetitions: 1,
    })).toThrow('sample minimums')
  })
})
