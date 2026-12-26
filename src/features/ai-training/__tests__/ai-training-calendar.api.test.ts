import apiClient from '@/shared/api/apiClient'
import { getAiTrainingCalendar, rescheduleAiTrainingSession, updateAiTrainingProgress, updateAiTrainingSession } from '../api/ai-training-calendar.api'

jest.mock('@/shared/api/apiClient')
const mockApi = apiClient as jest.Mocked<typeof apiClient>

describe('ai-training-calendar.api', () => {
  beforeEach(() => jest.clearAllMocks())

  it('loads the calendar using ISO-8601 offset timestamps', async () => {
    mockApi.get.mockResolvedValue({ data: { success: true, data: [{ id: 'session-1', status: 'PLANNED' }] } } as any)
    const from = new Date('2026-12-28T00:00:00.000Z')
    const to = new Date('2027-01-28T00:00:00.000Z')

    const result = await getAiTrainingCalendar(from, to)

    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('session-1')
    expect(mockApi.get).toHaveBeenCalledWith('/ai/training-programs/sessions', {
      params: { from: from.toISOString(), to: to.toISOString() },
    })
  })

  it('sends progress updates for the exact active session', async () => {
    mockApi.patch.mockResolvedValue({ data: { success: true, data: { id: 'session-1', completedExerciseIds: ['ex-1'] } } } as any)

    const result = await updateAiTrainingProgress('session-1', ['ex-1'])

    expect(result.completedExerciseIds).toEqual(['ex-1'])
    expect(mockApi.patch).toHaveBeenCalledWith(
      '/ai/training-programs/sessions/session-1/progress',
      { completedExerciseIds: ['ex-1'] },
    )
  })

  it('reschedules a session with an explicit IANA timezone', async () => {
    const scheduledAt = new Date('2027-01-03T17:30:00.000Z')
    mockApi.patch.mockResolvedValue({ data: { success: true, data: { id: 'session-1' } } } as any)

    await rescheduleAiTrainingSession('session-1', scheduledAt, 'Europe/Rome')

    expect(mockApi.patch).toHaveBeenCalledWith(
      '/ai/training-programs/sessions/session-1/reschedule',
      { scheduledAt: scheduledAt.toISOString(), timeZoneId: 'Europe/Rome' },
    )
  })

  it('starts a planned session through its dedicated endpoint', async () => {
    mockApi.post.mockResolvedValue({ data: { success: true, data: { id: 'session-1', status: 'IN_PROGRESS' } } } as any)

    const result = await updateAiTrainingSession('session-1', 'start')

    expect(result.status).toBe('IN_PROGRESS')
    expect(mockApi.post).toHaveBeenCalledWith('/ai/training-programs/sessions/session-1/start', {})
  })

  it('skips a planned session through its dedicated endpoint', async () => {
    mockApi.post.mockResolvedValue({ data: { success: true, data: { id: 'session-1', status: 'SKIPPED' } } } as any)

    const result = await updateAiTrainingSession('session-1', 'skip')

    expect(result.status).toBe('SKIPPED')
    expect(mockApi.post).toHaveBeenCalledWith('/ai/training-programs/sessions/session-1/skip', {})
  })

  it('always sends a JSON body when completing a session without optional feedback', async () => {
    mockApi.post.mockResolvedValue({ data: { success: true, data: { id: 'session-1' } } } as any)

    await updateAiTrainingSession('session-1', 'complete')

    expect(mockApi.post).toHaveBeenCalledWith(
      '/ai/training-programs/sessions/session-1/complete',
      {},
    )
  })
})
