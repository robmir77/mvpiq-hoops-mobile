import apiClient from '@/shared/api/apiClient'

export interface FriendUser {
    id: string
    username: string
    displayName?: string | null
    avatarUrl?: string | null
    bio?: string | null
    publicProfile: boolean
    relationshipStatus: 'ACCEPTED' | 'NONE' | 'BLOCKED'
    since?: string | null
}

export interface FriendRequest {
    requestId: string
    userId: string
    username: string
    displayName?: string | null
    avatarUrl?: string | null
    createdAt: string
}

const getErrorMessage = (error: any, fallback: string) =>
    error?.response?.data?.message || error?.response?.data || error?.message || fallback

export const getFriends = async (userId: string): Promise<FriendUser[]> => {
    const response = await apiClient.get<FriendUser[]>(`/friends/${userId}`)
    return response.data ?? []
}

export const getIncomingFriendRequests = async (userId: string): Promise<FriendRequest[]> => {
    const response = await apiClient.get<FriendRequest[]>(`/friends/${userId}/requests/incoming`)
    return response.data ?? []
}

export const getOutgoingFriendRequests = async (userId: string): Promise<FriendRequest[]> => {
    const response = await apiClient.get<FriendRequest[]>(`/friends/${userId}/requests/outgoing`)
    return response.data ?? []
}

export const discoverFriends = async (userId: string, query = ''): Promise<FriendUser[]> => {
    const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''
    const response = await apiClient.get<FriendUser[]>(`/friends/${userId}/suggestions${suffix}`)
    return response.data ?? []
}

export const getBlockedUsers = async (userId: string): Promise<FriendUser[]> => {
    const response = await apiClient.get<FriendUser[]>(`/friends/${userId}/blocked`)
    return response.data ?? []
}

export const sendFriendRequest = async (userId: string, targetUserId: string): Promise<FriendRequest> => {
    try {
        const response = await apiClient.post<FriendRequest>(`/friends/${userId}/requests`, { targetUserId })
        return response.data
    } catch (error: any) {
        throw new Error(getErrorMessage(error, 'Impossibile inviare la richiesta'))
    }
}

export const acceptFriendRequest = async (userId: string, requesterId: string): Promise<void> => {
    await apiClient.post(`/friends/${userId}/requests/${requesterId}/accept`)
}

export const declineFriendRequest = async (userId: string, requesterId: string): Promise<void> => {
    await apiClient.post(`/friends/${userId}/requests/${requesterId}/decline`)
}

export const cancelFriendRequest = async (userId: string, targetId: string): Promise<void> => {
    await apiClient.delete(`/friends/${userId}/requests/${targetId}`)
}

export const removeFriend = async (userId: string, friendId: string): Promise<void> => {
    await apiClient.delete(`/friends/${userId}/${friendId}`)
}

export const blockUser = async (userId: string, targetId: string): Promise<void> => {
    await apiClient.post(`/friends/${userId}/blocked/${targetId}`)
}

export const unblockUser = async (userId: string, targetId: string): Promise<void> => {
    await apiClient.delete(`/friends/${userId}/blocked/${targetId}`)
}
