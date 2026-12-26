import { useState, useEffect, useContext, useCallback } from 'react'
import { AuthContext } from '@/features/auth/context/AuthContext'
import {
  getTrainerProfile,
  createTrainerProfile,
  updateTrainerProfile,
  getTrainerPrograms,
  TrainerProfile,
  TrainingProgram,
} from '../api/trainer.api'

export const useTrainer = (trainerId?: string) => {
  const auth = useContext(AuthContext)
  const [profile, setProfile] = useState<TrainerProfile | null>(null)
  const [programs, setPrograms] = useState<TrainingProgram[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [profileMissing, setProfileMissing] = useState(false)
  const [isEditing, setIsEditing] = useState(false)

  const userId = trainerId || auth?.user?.id

  const loadTrainerData = useCallback(async (showLoading = true) => {
    if (!userId) {
      setLoading(false)
      setLoadError(true)
      return
    }

    if (showLoading) setLoading(true)
    setLoadError(false)
    setProfileMissing(false)
    try {
      const profileData = await getTrainerProfile(userId)
      setProfile(profileData)
      setProfileMissing(false)
      try {
        setPrograms(await getTrainerPrograms(userId))
      } catch (programError) {
        console.warn('Trainer programs are not available yet:', programError)
        setPrograms([])
      }
    } catch (error) {
      const status = error && typeof error === 'object' && 'response' in error
        ? (error as any).response?.status
        : undefined
      if (status === 404) {
        setProfile(null)
        setProfileMissing(true)
        setPrograms([])
      } else {
        // Keep any previously loaded profile visible during a transient failure.
        setLoadError(true)
        console.error('Error loading trainer data:', error)
      }
    } finally {
      if (showLoading) setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void loadTrainerData(true)
  }, [loadTrainerData])

  const createProfile = async (profileData: Partial<TrainerProfile>) => {
    if (!userId) throw new Error('User ID is required')
    const newProfile = await createTrainerProfile({ ...profileData, userId })
    setProfile(newProfile)
    setProfileMissing(false)
    setLoadError(false)
    return newProfile
  }

  const updateProfile = async (updates: Partial<TrainerProfile>) => {
    if (!userId) throw new Error('User ID is required')
    const updatedProfile = await updateTrainerProfile(userId, updates)
    setProfile(updatedProfile)
    return updatedProfile
  }

  return {
    profile,
    programs,
    loading,
    loadError,
    profileMissing,
    isEditing,
    setIsEditing,
    createProfile,
    updateProfile,
    refresh: () => loadTrainerData(false),
    retry: () => loadTrainerData(true),
  }
}
