export type TrainerSpecialization = 
  | 'SHOOTING'           // Tiro
  | 'BALL_HANDLING'      // Palleggio
  | 'FOOTWORK'           // Footwork
  | 'DEFENSE'            // Difesa
  | 'PHYSICAL'           // Preparazione fisica
  | 'MENTAL'             // Preparazione mentale
  | 'TACTICS'            // Tattica
  | 'GENERAL'            // Allenamento generale

export type CertificationLevel = 
  | 'NONE'
  | 'BASIC'
  | 'INTERMEDIATE' 
  | 'ADVANCED'
  | 'ELITE'

export type TrainerProfile = {
  id: string
  userId: string
  bio: string
  experience: number // anni di esperienza
  specializations: TrainerSpecialization[]
  certificationLevel: CertificationLevel
  certifications: Certification[]
  achievements: Achievement[]
  stats: TrainerStats
  socialLinks: SocialLink[]
  isVerified: boolean
  rating: number // 1-5
  reviewCount: number
  createdAt: string
  updatedAt: string
}

export type Certification = {
  id: string
  name: string
  issuer: string
  issueDate: string
  expiryDate?: string
  credentialUrl?: string
  isVerified: boolean
}

export type Achievement = {
  id: string
  title: string
  description: string
  date: string
  type: 'CHAMPIONSHIP' | 'TOURNAMENT' | 'RECOGNITION' | 'OTHER'
  isVerified: boolean
}

export type TrainerStats = {
  athletesTrained: number
  programsCreated: number
  totalSessions: number
  averageRating: number
  responseRate: number
  successRate: number
}

export type SocialLink = {
  platform: 'instagram' | 'twitter' | 'linkedin' | 'youtube' | 'website'
  url: string
  username: string
}

export type TrainingProgram = {
  id: string
  title: string
  description?: string | null
  programJson?: Record<string, unknown> | unknown[] | null
  isPublic: boolean
  estimatedDurationMinutes?: number | null
  difficulty?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | null
  tags: string[]
  sourceType: 'MANUAL' | 'AI_GENERATED' | 'AI_ADAPTED'
  generatedByAi: boolean
  generationStatus: 'PENDING' | 'GENERATING' | 'COMPLETED' | 'FAILED'
  publishedAt?: string | null
  createdAt: string
  updatedAt: string
}

export type TrainerReview = {
  id: string
  trainerId: string
  reviewerId: string
  rating: number
  comment: string
  isPublic: boolean
  createdAt: string
}


export type TrainingProgramAssignmentStatus = 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export type TrainingProgramAssignment = {
  id: string
  status: TrainingProgramAssignmentStatus
  startsAt?: string | null
  targetEndAt?: string | null
  completedAt?: string | null
  notes?: string | null
  createdAt: string
  trainerId: string
  trainerDisplayName?: string | null
  athleteId: string
  athleteDisplayName?: string | null
  program: TrainingProgram
}


export type TrainingAssignmentSessionStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type TrainingAssignmentSession = {
  id: string
  weekNumber: number
  sessionNumber: number
  title: string
  scheduledAt: string
  plannedDurationMinutes?: number | null
  exercises: any[]
  status: TrainingAssignmentSessionStatus
  startedAt?: string | null
  completedAt?: string | null
  actualDurationMinutes?: number | null
  perceivedEffort?: number | null
  athleteNotes?: string | null
  trainerNotes?: string | null
}
