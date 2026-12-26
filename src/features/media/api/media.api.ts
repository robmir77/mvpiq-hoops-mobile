import apiClient from '@/shared/api/apiClient'

export type MediaAsset = {
    id: string
    ownerId?: string | null
    ownerDisplayName?: string
    title?: string
    description?: string
    mediaType: string
    storageUrl?: string | null
    thumbnailUrl?: string
    durationSeconds?: number
    width?: number
    height?: number
    visibility?: 'PRIVATE' | 'PUBLIC' | 'FRIENDS'
    mimeType?: string
    fileSizeBytes?: number
    createdAt?: string
}

export async function fetchMyMedia(userId: string): Promise<MediaAsset[]> {
    const response = await apiClient.get<MediaAsset[]>(`/videos/${userId}?requesterId=${userId}`)
    return response.data
}

export async function fetchPublicMedia(): Promise<MediaAsset[]> {
    const response = await apiClient.get<MediaAsset[]>('/media/public')
    return response.data
}

export async function uploadMediaVideo(userId: string, asset: { uri: string; fileName?: string | null; mimeType?: string | null }, title: string, description: string, visibility: string): Promise<MediaAsset> {
    const form = new FormData()
    form.append('file', {
        uri: asset.uri,
        name: asset.fileName || `video-${Date.now()}.mp4`,
        type: asset.mimeType || 'video/mp4',
    } as any)
    form.append('userId', userId)
    form.append('title', title)
    form.append('description', description)
    form.append('visibility', visibility)
    form.append('contentType', asset.mimeType || 'video/mp4')
    const response = await apiClient.post<MediaAsset>('/videos/upload', form)
    return response.data
}

export async function deleteMedia(userId: string, mediaId: string): Promise<void> {
    await apiClient.delete(`/media/${mediaId}?userId=${userId}`)
}


/** Guardian-only metadata review endpoint. Private originals are never signed for guardians. */
export async function fetchVideosByAthlete(athleteId: string, requesterId: string): Promise<MediaAsset[]> {
    const response = await apiClient.get<MediaAsset[]>(
        `/videos/${encodeURIComponent(athleteId)}?requesterId=${encodeURIComponent(requesterId)}`
    )
    return response.data
}

export async function grantMediaPublicationConsent(
    mediaId: string,
    guardianRelationshipId?: string
): Promise<{ consentId: string; status: string; consentType: string }> {
    const response = await apiClient.post(`/media/${encodeURIComponent(mediaId)}/publication-consent`, {
        policyVersion: 'media-publication-v1.0',
        ...(guardianRelationshipId ? { guardianRelationshipId } : {}),
    })
    return response.data
}

export async function revokeMediaPublicationConsent(
    mediaId: string
): Promise<{ consentId: string; status: string; consentType: string }> {
    const response = await apiClient.delete(`/media/${encodeURIComponent(mediaId)}/publication-consent`)
    return response.data
}
