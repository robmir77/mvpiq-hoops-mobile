import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getAiTrainingCalendar, rescheduleAiTrainingSession, updateAiTrainingProgress, updateAiTrainingSession } from '../api/ai-training-calendar.api'

export function useAiTrainingCalendar(from: Date, to: Date) {
  return useQuery({
    queryKey: ['ai-training-calendar', from.toISOString(), to.toISOString()],
    queryFn: () => getAiTrainingCalendar(from, to),
    staleTime: 20_000,
  })
}
export function useAiTrainingSessionActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: ['ai-training-calendar'] })
  const reschedule = useMutation({ mutationFn: ({ id, date, timeZoneId }: { id: string; date: Date; timeZoneId: string }) => rescheduleAiTrainingSession(id, date, timeZoneId), onSuccess: refresh })
  const progress = useMutation({ mutationFn: ({ id, completedExerciseIds }: { id: string; completedExerciseIds: string[] }) => updateAiTrainingProgress(id, completedExerciseIds), onSuccess: refresh })
  const update = useMutation({ mutationFn: ({ id, action, data }: { id: string; action: 'skip' | 'start' | 'complete'; data?: { actualDurationMinutes?: number; perceivedEffort?: number; athleteNotes?: string } }) => updateAiTrainingSession(id, action, data), onSuccess: refresh })
  return { reschedule, update, progress }
}
