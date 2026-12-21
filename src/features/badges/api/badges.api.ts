import apiClient from '@/shared/api/apiClient'
import { unwrapApiResponse } from '@/shared/api/unwrapApiResponse'
import { Badge, UserBadge } from '../types/badges.types'

export type { Badge, UserBadge }

interface BackendBadge {
  id: string
  code: string
  name: string
  description?: string
  points?: number
  iconUrl?: string | null
  rarity?: string
}

interface BackendAthleteBadge {
  id: string
  obtainedAt?: string
  obtained_at?: string
  badge: BackendBadge
}

const normalizeBadge = (assignment: BackendAthleteBadge): UserBadge => {
  const badge = assignment.badge
  return {
    id: badge.id,
    type: badge.code,
    name: badge.name,
    description: badge.description ?? '',
    icon: '🏅',
    rarity: (['COMMON', 'RARE', 'EPIC', 'LEGENDARY'].includes(badge.rarity ?? '')
      ? badge.rarity
      : 'COMMON') as Badge['rarity'],
    points: badge.points ?? 0,
    unlockedAt: assignment.obtainedAt ?? assignment.obtained_at ?? new Date(0).toISOString(),
    progress: 1,
    maxProgress: 1,
  }
}

export const getUserBadges = async (userId: string): Promise<UserBadge[]> => {
  try {
    const response = await apiClient.get<BackendAthleteBadge[]>(
      `/players/${userId}/gamification/badges`
    )
    return unwrapApiResponse(response.data).map(normalizeBadge)
  } catch (error) {
    console.error('Error fetching user badges:', error)
    return []
  }
}
