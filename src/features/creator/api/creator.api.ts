import apiClient from '@/shared/api/apiClient'
import { unwrapApiResponse } from '@/shared/api/unwrapApiResponse'

export type CreatorProfileVisibility = 'PRIVATE' | 'PUBLIC'

export type CreatorPortfolioItem = {
  id: string
  title?: string | null
  description?: string | null
  mediaType?: string | null
  storageUrl?: string | null
  thumbnailUrl?: string | null
  durationSeconds?: number | null
  visibility?: string | null
}

export type CreatorProfile = {
  id?: string
  userId: string
  displayName?: string | null
  avatarUrl?: string | null
  headline?: string | null
  bio?: string | null
  organizationName?: string | null
  websiteUrl?: string | null
  contentCategories: string[]
  languages: string[]
  visibility: CreatorProfileVisibility
  portfolio?: CreatorPortfolioItem[]
  createdAt?: string
  updatedAt?: string
}

export type CreatorProfileInput = Omit<CreatorProfile,
  'id' | 'userId' | 'displayName' | 'avatarUrl' | 'portfolio' | 'createdAt' | 'updatedAt'>

export const getMyCreatorProfile = async (): Promise<CreatorProfile> => {
  const response = await apiClient.get('/creator/profile/me')
  return unwrapApiResponse<CreatorProfile>(response.data)
}

export const updateMyCreatorProfile = async (profile: CreatorProfileInput): Promise<CreatorProfile> => {
  const response = await apiClient.put('/creator/profile/me', profile)
  return unwrapApiResponse<CreatorProfile>(response.data)
}

export const getPublicCreatorProfile = async (creatorId: string): Promise<Omit<CreatorProfile, 'visibility' | 'createdAt' | 'updatedAt'>> => {
  const response = await apiClient.get(`/creator/profile/public/${encodeURIComponent(creatorId)}`)
  return unwrapApiResponse(response.data)
}
