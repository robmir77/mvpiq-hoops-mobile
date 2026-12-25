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

export const getTrainerProfile = async (_userId: string): Promise<TrainerProfile> => {
  const response = await apiClient.get('/trainer/profile/me')
  return unwrapApiResponse<TrainerProfile>(response.data)
}

export const createTrainerProfile = async (profile: Partial<TrainerProfile>): Promise<TrainerProfile> => {
  const response = await apiClient.put('/trainer/profile/me', profile)
  return unwrapApiResponse<TrainerProfile>(response.data)
}

export const updateTrainerProfile = async (_userId: string, updates: Partial<TrainerProfile>): Promise<TrainerProfile> => {
  const response = await apiClient.put('/trainer/profile/me', updates)
  return unwrapApiResponse<TrainerProfile>(response.data)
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
  /** TrainerService maps both id and userId to the owning user ID. */
  id: string
  userId: string
  displayName: string
  avatarUrl?: string | null
  headline?: string | null
  bio?: string | null
  experienceYears?: number | null
  specializations?: TrainerSpecialization[]
  certificationSummary?: string | null
  methodology?: string | null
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

export type TrainingProgramInterestStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN'

export type TrainingProgramInterestRequest = {
  id: string
  programId: string
  programTitle: string
  trainerId: string
  trainerDisplayName?: string | null
  athleteId: string
  athleteDisplayName?: string | null
  message?: string | null
  status: TrainingProgramInterestStatus
  createdAt: string
  respondedAt?: string | null
}

export const getPublicTrainerPrograms = async (trainerId: string): Promise<TrainingProgram[]> => {
  const response = await apiClient.get(`/trainer/public/${encodeURIComponent(trainerId)}/programs`)
  return response.data
}

export const requestTrainingProgramInterest = async (
  programId: string,
  message?: string
): Promise<TrainingProgramInterestRequest> => {
  const response = await apiClient.post(`/training/programs/${encodeURIComponent(programId)}/interest`, {
    message: message?.trim() || null,
  })
  return response.data
}

export const getMyTrainingProgramInterestRequests = async (): Promise<TrainingProgramInterestRequest[]> => {
  const response = await apiClient.get('/training/program-interest/mine')
  return response.data
}

export const getTrainerProgramInterestRequests = async (): Promise<TrainingProgramInterestRequest[]> => {
  const response = await apiClient.get('/training/program-interest/inbox')
  return response.data
}

export const respondToTrainingProgramInterestRequest = async (
  requestId: string,
  status: 'ACCEPTED' | 'DECLINED'
): Promise<TrainingProgramInterestRequest> => {
  const response = await apiClient.patch(`/training/program-interest/${encodeURIComponent(requestId)}`, { status })
  return response.data
}

export const withdrawTrainingProgramInterestRequest = async (requestId: string): Promise<void> => {
  await apiClient.delete(`/training/program-interest/${encodeURIComponent(requestId)}`)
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

export type TrainerDataAccessConsent = {
  id: string
  subjectUserId: string
  consentType: 'TRAINER_DATA_ACCESS'
  trainerUserId: string
  policyVersion: string
  status: 'GRANTED' | 'REVOKED' | 'DENIED'
  eventBy: string
  guardianRelationshipId?: string | null
  source: string
  occurredAt: string
}

export const getTrainerDataAccessConsent = async (
  athleteId: string,
  trainerId: string
): Promise<TrainerDataAccessConsent | null> => {
  const response = await apiClient.get(
    `/athletes/${encodeURIComponent(athleteId)}/consents/current`,
    { params: { consentType: 'TRAINER_DATA_ACCESS', trainerId } }
  )
  return unwrapApiResponse<TrainerDataAccessConsent | null>(response.data)
}

export const recordTrainerDataAccessConsent = async (
  athleteId: string,
  trainerId: string,
  status: 'GRANTED' | 'REVOKED',
  evidenceReference?: string,
  guardianRelationshipId?: string
): Promise<TrainerDataAccessConsent> => {
  const response = await apiClient.post(
    `/athletes/${encodeURIComponent(athleteId)}/consents`,
    {
      consentType: 'TRAINER_DATA_ACCESS',
      trainerId,
      policyVersion: 'trainer-data-access-v1',
      status,
      guardianRelationshipId: guardianRelationshipId || null,
      evidenceReference: evidenceReference || null,
    }
  )
  return unwrapApiResponse<TrainerDataAccessConsent>(response.data)
}


export type GuardianRelationshipStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVOKED'

export type GuardianRelationship = {
  id: string
  athleteId: string
  guardianId: string
  relationshipType: string
  status: GuardianRelationshipStatus
  requestedBy: string
  acceptedBy?: string | null
  acceptedAt?: string | null
  verifiedBy?: string | null
  athleteDisplayName?: string | null
  guardianDisplayName?: string | null
  verifiedAt?: string | null
  verificationReferencePresent?: boolean
  rejectedBy?: string | null
  rejectedAt?: string | null
  rejectionReason?: string | null
  createdAt: string
}

export const requestGuardianRelationship = async (
  athleteId: string,
  guardianId: string | null,
  relationshipType: string
): Promise<GuardianRelationship> => {
  const response = await apiClient.post(
    `/athletes/${encodeURIComponent(athleteId)}/guardians`,
    { guardianId, relationshipType }
  )
  return unwrapApiResponse<GuardianRelationship>(response.data)
}

export const getMyGuardianRelationships = async (): Promise<GuardianRelationship[]> => {
  const response = await apiClient.get('/guardians/mine')
  return unwrapApiResponse<GuardianRelationship[]>(response.data)
}

export const getAthleteGuardianRelationships = async (athleteId: string): Promise<GuardianRelationship[]> => {
  const response = await apiClient.get(`/athletes/${encodeURIComponent(athleteId)}/guardians`)
  return unwrapApiResponse<GuardianRelationship[]>(response.data)
}

export const getPendingGuardianRelationships = async (): Promise<GuardianRelationship[]> => {
  const response = await apiClient.get('/guardians/pending')
  return unwrapApiResponse<GuardianRelationship[]>(response.data)
}

export const acceptGuardianRelationship = async (relationshipId: string): Promise<GuardianRelationship> => {
  const response = await apiClient.post(`/guardians/${encodeURIComponent(relationshipId)}/accept`)
  return unwrapApiResponse<GuardianRelationship>(response.data)
}

export const verifyGuardianRelationship = async (
  relationshipId: string,
  verificationReference: string
): Promise<GuardianRelationship> => {
  const response = await apiClient.post(
    `/guardians/${encodeURIComponent(relationshipId)}/verify`,
    { verificationReference: verificationReference.trim() }
  )
  return unwrapApiResponse<GuardianRelationship>(response.data)
}

export const rejectGuardianRelationship = async (
  relationshipId: string,
  rejectionReason: string
): Promise<GuardianRelationship> => {
  const response = await apiClient.post(
    `/guardians/${encodeURIComponent(relationshipId)}/reject`,
    { rejectionReason: rejectionReason.trim() }
  )
  return unwrapApiResponse<GuardianRelationship>(response.data)
}

export const revokeGuardianRelationship = async (relationshipId: string): Promise<GuardianRelationship> => {
  const response = await apiClient.delete(`/guardians/${encodeURIComponent(relationshipId)}`)
  return unwrapApiResponse<GuardianRelationship>(response.data)
}

export const getAthleteTrainingProgramInterestRequests = async (
  athleteId: string
): Promise<TrainingProgramInterestRequest[]> => {
  const response = await apiClient.get(`/athletes/${encodeURIComponent(athleteId)}/program-interest`)
  return unwrapApiResponse<TrainingProgramInterestRequest[]>(response.data)
}
