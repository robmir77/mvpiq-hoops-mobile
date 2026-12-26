import apiClient from '@/shared/api/apiClient'

export type AiTrainingSessionStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED'
export interface AiTrainingScheduledSession {
  id: string
  weekNumber: number
  sessionNumber: number
  title: string
  exercises: Array<{ exerciseId?: string; name?: string; durationMinutes?: number; sets?: number; repetitions?: number; notes?: string }>
  plannedDurationMinutes?: number
  scheduledAt: string
  originalScheduledAt: string
  timeZoneId: string
  status: AiTrainingSessionStatus
  rescheduleCount: number
  completedExerciseIds?: string[]
  startedAt?: string
  completedAt?: string
  actualDurationMinutes?: number
  perceivedEffort?: number
  athleteNotes?: string
}
type Envelope<T> = { data?: T }
const unwrap = <T,>(value: Envelope<T> | T): T => value && typeof value === 'object' && 'data' in value ? (value as Envelope<T>).data as T : value as T

export async function getAiTrainingCalendar(from: Date, to: Date): Promise<AiTrainingScheduledSession[]> {
  const response = await apiClient.get<Envelope<AiTrainingScheduledSession[]>>('/ai/training-programs/sessions', {
    params: { from: from.toISOString(), to: to.toISOString() },
  })
  const data = unwrap(response.data)
  return Array.isArray(data) ? data : []
}
export async function rescheduleAiTrainingSession(id: string, scheduledAt: Date, timeZoneId: string) {
  const response = await apiClient.patch<Envelope<AiTrainingScheduledSession>>(
    `/ai/training-programs/sessions/${id}/reschedule`,
    { scheduledAt: scheduledAt.toISOString(), timeZoneId },
  )
  return unwrap(response.data)
}
export async function updateAiTrainingProgress(id: string, completedExerciseIds: string[]) {
  const response = await apiClient.patch<Envelope<AiTrainingScheduledSession>>(
    `/ai/training-programs/sessions/${id}/progress`,
    { completedExerciseIds },
  )
  return unwrap(response.data)
}
export async function updateAiTrainingSession(id: string, action: 'skip' | 'start' | 'complete', data?: { actualDurationMinutes?: number; perceivedEffort?: number; athleteNotes?: string }) {
  const response = await apiClient.post<Envelope<AiTrainingScheduledSession>>(
    `/ai/training-programs/sessions/${id}/${action}`, data ?? {},
  )
  return unwrap(response.data)
}
