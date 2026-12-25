// src/features/scouting/api/scouting.api.ts

import apiClient from '@/shared/api/apiClient'
import { unwrapApiResponse } from '@/shared/api/unwrapApiResponse'

export interface ScoutSavedFilter {
    id: string
    scoutId: string
    name: string
    filterJson: Record<string, any>
    createdAt?: string
    updatedAt?: string
}

export interface CreateScoutFilterRequest {
    scoutId: string
    name: string
    filterJson: Record<string, any>
}

export interface UpdateScoutFilterRequest {
    name: string
    filterJson: Record<string, any>
}

export const createScoutFilter = async (
    filter: CreateScoutFilterRequest
): Promise<ScoutSavedFilter> => {
    try {
        const response = await apiClient.post<ScoutSavedFilter>(
            '/scout/filters',
            filter
        )

        return unwrapApiResponse(response.data)
    } catch (error: any) {
        console.error(
            'Errore creazione filtro scout:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore creazione filtro scout'
        )
    }
}

export const updateScoutFilter = async (
    id: string,
    filter: UpdateScoutFilterRequest
): Promise<ScoutSavedFilter> => {
    try {
        const response = await apiClient.put<ScoutSavedFilter>(
            `/scout/filters/${id}`,
            filter
        )

        return unwrapApiResponse(response.data)
    } catch (error: any) {
        console.error(
            'Errore aggiornamento filtro scout:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore aggiornamento filtro scout'
        )
    }
}

export const deleteScoutFilter = async (
    id: string
): Promise<void> => {
    try {
        await apiClient.delete(`/scout/filters/${id}`)
    } catch (error: any) {
        console.error(
            'Errore eliminazione filtro scout:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore eliminazione filtro scout'
        )
    }
}

export const getScoutFilter = async (
    id: string
): Promise<ScoutSavedFilter> => {
    try {
        const response = await apiClient.get<ScoutSavedFilter>(
            `/scout/filters/${id}`
        )

        return unwrapApiResponse(response.data)
    } catch (error: any) {
        console.error(
            'Errore caricamento filtro scout:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore caricamento filtro scout'
        )
    }
}

export const getScoutFilters = async (
    scoutId: string
): Promise<ScoutSavedFilter[]> => {
    try {
        const response = await apiClient.get<ScoutSavedFilter[]>(
            `/scout/filters/scout/${scoutId}`
        )

        return unwrapApiResponse(response.data)
    } catch (error: any) {
        console.error(
            'Errore caricamento filtri scout:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore caricamento filtri scout'
        )
    }
}

export const searchScoutFilters = async (
    scoutId: string,
    name: string
): Promise<ScoutSavedFilter[]> => {
    try {
        const response = await apiClient.get<ScoutSavedFilter[]>(
            `/scout/filters/search?scoutId=${scoutId}&name=${encodeURIComponent(name)}`
        )

        return unwrapApiResponse(response.data)
    } catch (error: any) {
        console.error(
            'Errore ricerca filtri scout:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore ricerca filtri scout'
        )
    }
}

export interface ScoutPublicPlayer {
    playerId: string
    displayName: string
    avatarUrl?: string | null
    bio?: string | null
    level?: string | null
    position?: string | null
    verified?: boolean
    publicCvUrl?: string | null
}

export const searchPlayers = async (
    filters: { query?: string; level?: string; position?: string; limit?: number }
): Promise<ScoutPublicPlayer[]> => {
    try {
        const response = await apiClient.post<ScoutPublicPlayer[]>(
            '/scout/search',
            filters
        )

        return unwrapApiResponse(response.data)
    } catch (error: any) {
        console.error(
            'Errore ricerca giocatori:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore ricerca giocatori'
        )
    }
}

export const getScoutRankings = async (
    scope: string,
    scopeValue: string
): Promise<any[]> => {
    try {
        const response = await apiClient.get<any[]>(
            `/scout/rankings?scope=${scope}&scopeValue=${encodeURIComponent(scopeValue)}`
        )

        return unwrapApiResponse(response.data)
    } catch (error: any) {
        console.error(
            'Errore caricamento ranking scout:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore caricamento ranking scout'
        )
    }
}

export const getScoutPlayerProfile = async (
    playerId: string
): Promise<ScoutPublicPlayer & { publicProfile: boolean }> => {
    try {
        const response = await apiClient.get(
            `/scout/players/${playerId}/profile`
        )

        return unwrapApiResponse(response.data)
    } catch (error: any) {
        console.error(
            'Errore caricamento profilo scout giocatore:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore caricamento profilo scout giocatore'
        )
    }
}

export type ScoutProfileVisibility = 'PRIVATE' | 'PUBLIC'

export type ScoutProfile = {
    id?: string
    userId: string
    displayName?: string | null
    avatarUrl?: string | null
    headline?: string | null
    bio?: string | null
    experienceYears?: number | null
    organizationName?: string | null
    specializations: string[]
    competitionLevels: string[]
    geographicAreas: string[]
    visibility: ScoutProfileVisibility
    createdAt?: string
    updatedAt?: string
}

export type ScoutProfileInput = Omit<ScoutProfile, 'id' | 'userId' | 'displayName' | 'avatarUrl' | 'createdAt' | 'updatedAt'>

export const getMyScoutProfile = async (): Promise<ScoutProfile> => {
    const response = await apiClient.get('/scout/profile/me')
    return unwrapApiResponse<ScoutProfile>(response.data)
}

export const updateMyScoutProfile = async (profile: ScoutProfileInput): Promise<ScoutProfile> => {
    const response = await apiClient.put('/scout/profile/me', profile)
    return unwrapApiResponse<ScoutProfile>(response.data)
}

export const getPublicScoutProfile = async (scoutId: string): Promise<Omit<ScoutProfile, 'visibility' | 'createdAt' | 'updatedAt'>> => {
    const response = await apiClient.get(`/scout/profile/public/${encodeURIComponent(scoutId)}`)
    return unwrapApiResponse(response.data)
}
