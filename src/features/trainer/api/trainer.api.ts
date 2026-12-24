import apiClient from '@/shared/api/apiClient'
import { unwrapApiResponse } from '@/shared/api/unwrapApiResponse'
import { 
  TrainerProfile, 
  TrainingProgram, 
  TrainerReview,
  TrainerSpecialization,
  TrainingProgramAssignment,
  TrainingProgramAssignmentStatus,
  TrainingAssignmentSession,
} from '../types/trainer.types'

// Export types for use in other components
export type { TrainerProfile, TrainingProgram, TrainerReview, TrainerSpecialization, TrainingProgramAssignment, TrainingProgramAssignmentStatus, TrainingAssignmentSession }

export const getTrainerProfile = async (userId: string): Promise<TrainerProfile> => {
  try {
    const response = await apiClient.get(`/trainer/${userId}`)
    return response.data
  } catch (error) {
    console.error('Error fetching trainer profile:', error)
    throw error
  }
}

export const createTrainerProfile = async (profile: Partial<TrainerProfile>): Promise<TrainerProfile> => {
  try {
    const response = await apiClient.post('/trainer', profile)
    return response.data
  } catch (error) {
    console.error('Error creating trainer profile:', error)
    throw error
  }
}

export const updateTrainerProfile = async (userId: string, updates: Partial<TrainerProfile>): Promise<TrainerProfile> => {
  try {
    const response = await apiClient.put(`/trainer/${userId}`, updates)
    return response.data
  } catch (error) {
    console.error('Error updating trainer profile:', error)
    throw error
  }
}

export const getTrainerPrograms = async (trainerId: string): Promise<TrainingProgram[]> => {
  try {
    const response = await apiClient.get(`/trainer/${trainerId}/programs`)
    return response.data
  } catch (error: any) {
    console.error('Error fetching trainer programs:', error)
    throw new Error(error?.response?.data?.message || 'Errore caricamento programmi')
  }
}

export const createTrainingProgram = async (program: Partial<TrainingProgram>): Promise<TrainingProgram> => {
  try {
    const response = await apiClient.post('/training/programs', program)
    return response.data
  } catch (error) {
    console.error('Error creating training program:', error)
    throw error
  }
}

export const updateTrainingProgram = async (
  programId: string,
  updates: Partial<TrainingProgram>
): Promise<TrainingProgram> => {
  try {
    const response = await apiClient.put(`/training/programs/${programId}`, updates)
    return response.data
  } catch (error) {
    console.error('Error updating training program:', error)
    throw error
  }
}

export const getTrainerProgramAssignments = async (trainerId: string): Promise<TrainingProgramAssignment[]> => {
  const response = await apiClient.get(`/trainer/${trainerId}/assignments`)
  return response.data
}

export const assignTrainingProgram = async (
  programId: string,
  input: { athleteId: string; startsAt?: string | null; targetEndAt?: string | null; notes?: string | null }
): Promise<TrainingProgramAssignment> => {
  const response = await apiClient.post(`/training/programs/${programId}/assignments`, input)
  return response.data
}

export const getMyTrainingProgramAssignments = async (): Promise<TrainingProgramAssignment[]> => {
  const response = await apiClient.get('/training/assignments/mine')
  return response.data
}

export const updateTrainingProgramAssignmentStatus = async (
  assignmentId: string,
  status: TrainingProgramAssignmentStatus
): Promise<TrainingProgramAssignment> => {
  const response = await apiClient.patch(`/training/assignments/${assignmentId}/status`, { status })
  return response.data
}

export const getTrainingAssignmentSessions = async (assignmentId: string): Promise<TrainingAssignmentSession[]> => {
  const response = await apiClient.get(`/training/assignments/${assignmentId}/sessions`)
  return response.data
}

export const createTrainingAssignmentSession = async (
  assignmentId: string,
  input: { weekNumber: number; sessionNumber: number; title: string; scheduledAt: string; plannedDurationMinutes?: number; exercises: any[]; trainerNotes?: string | null }
): Promise<TrainingAssignmentSession> => {
  const response = await apiClient.post(`/training/assignments/${assignmentId}/sessions`, input)
  return response.data
}

export const updateTrainingAssignmentSession = async (
  assignmentId: string,
  sessionId: string,
  input: { weekNumber?: number; sessionNumber?: number; title?: string; scheduledAt?: string; plannedDurationMinutes?: number; exercises?: any[]; trainerNotes?: string | null }
): Promise<TrainingAssignmentSession> => {
  const response = await apiClient.put(`/training/assignments/${assignmentId}/sessions/${sessionId}`, input)
  return response.data
}

export const startTrainingAssignmentSession = async (assignmentId: string, sessionId: string): Promise<TrainingAssignmentSession> => {
  const response = await apiClient.post(`/training/assignments/${assignmentId}/sessions/${sessionId}/start`)
  return response.data
}

export const completeTrainingAssignmentSession = async (
  assignmentId: string,
  sessionId: string,
  input: { actualDurationMinutes?: number; perceivedEffort?: number; athleteNotes?: string }
): Promise<TrainingAssignmentSession> => {
  const response = await apiClient.post(`/training/assignments/${assignmentId}/sessions/${sessionId}/complete`, input)
  return response.data
}

export const cancelTrainingAssignmentSession = async (assignmentId: string, sessionId: string): Promise<TrainingAssignmentSession> => {
  const response = await apiClient.post(`/training/assignments/${assignmentId}/sessions/${sessionId}/cancel`)
  return response.data
}

export const getTrainerReviews = async (trainerId: string): Promise<TrainerReview[]> => {
  try {
    const response = await apiClient.get(`/trainer/${trainerId}/reviews`)
    return response.data
  } catch (error) {
    console.error('Error fetching trainer reviews:', error)
    return []
  }
}

export const submitTrainerReview = async (review: Partial<TrainerReview>): Promise<TrainerReview> => {
  try {
    const response = await apiClient.post('/trainer/reviews', review)
    return response.data
  } catch (error) {
    console.error('Error submitting trainer review:', error)
    throw error
  }
}

export type PublicTrainerProfile = {
  id: string
  userId: string
  displayName: string
  avatarUrl?: string | null
  bio?: string | null
  isVerified: boolean
}

export const searchTrainers = async (filters: { query?: string } = {}): Promise<PublicTrainerProfile[]> => {
  try {
    const response = await apiClient.get('/trainer/search', {
      params: { query: filters.query?.trim() || undefined },
    })
    return unwrapApiResponse<PublicTrainerProfile[]>(response.data)
  } catch (error) {
    console.error('Error searching trainers:', error)
    throw error
  }
}

export const getPublicTrainerProfile = async (trainerId: string): Promise<PublicTrainerProfile> => {
  const response = await apiClient.get(`/trainer/public/${encodeURIComponent(trainerId)}`)
  return unwrapApiResponse<PublicTrainerProfile>(response.data)
}

/** Trainer-only social follow of a public player profile. This grants no access to private athlete data. */
export const followPlayer = async (playerId: string): Promise<void> => {
  await apiClient.post('/trainer/follow', { playerId })
}

export const unfollowPlayer = async (playerId: string): Promise<void> => {
  await apiClient.delete('/trainer/follow', { params: { playerId } })
}

export const isFollowingPlayer = async (playerId: string): Promise<boolean> => {
  const response = await apiClient.get('/trainer/follow/check', { params: { playerId } })
  const data = unwrapApiResponse<{ isFollowing: boolean }>(response.data)
  return data.isFollowing === true
}

export const enrollInProgram = async (programId: string): Promise<void> => {
  try {
    await apiClient.post(`/training/programs/${programId}/enroll`)
  } catch (error) {
    console.error('Error enrolling in program:', error)
    throw error
  }
}

// Constants for UI
export const SPECIALIZATION_LABELS: Record<TrainerSpecialization, string> = {
  SHOOTING: 'Tiro',
  BALL_HANDLING: 'Palleggio',
  FOOTWORK: 'Footwork',
  DEFENSE: 'Difesa',
  PHYSICAL: 'Prep. Fisica',
  MENTAL: 'Prep. Mentale',
  TACTICS: 'Tattica',
  GENERAL: 'Generale'
}

export const CERTIFICATION_LEVEL_LABELS = {
  NONE: 'Nessuna',
  BASIC: 'Base',
  INTERMEDIATE: 'Intermedia',
  ADVANCED: 'Avanzata',
  ELITE: 'Elite'
}

export const DIFFICULTY_LABELS = {
  BEGINNER: 'Principiante',
  INTERMEDIATE: 'Intermedio',
  ADVANCED: 'Avanzato'
}
