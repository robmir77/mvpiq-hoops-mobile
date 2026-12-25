// src/features/users/api/users.api.ts

import apiClient from '@/shared/api/apiClient'
import { OnlineUserDTO } from '../types/users.types'

export interface UserDTO {
    id: string
    username: string
    email: string
    displayName?: string
    role?: string
    createdAt?: string
    updatedAt?: string
}

export const getCurrentUser = async (
    userId: string
): Promise<UserDTO> => {
    try {
        const response = await apiClient.get<UserDTO>(
            `/users/me/${userId}`
        )

        return response.data
    } catch (error: any) {
        console.error(
            'Errore caricamento utente corrente:',
            error?.response?.data || error.message
        )

        throw new Error(
            error?.response?.data?.message || 'Errore caricamento utente corrente'
        )
    }
}

/**
 * GET Utenti online (Admin only)
 */
export const getOnlineUsers = async (
    minutesAgo: number = 15
): Promise<OnlineUserDTO[]> => {
    try {
        const response = await apiClient.get<OnlineUserDTO[]>(
            `/users/online?minutesAgo=${minutesAgo}`
        )
        return response.data
    } catch (error: any) {
        console.error(
            'Errore caricamento utenti online:',
            error?.response?.data || error.message
        )
        throw new Error(
            error?.response?.data?.message || 'Errore caricamento utenti online'
        )
    }
}


export type AdminUserDTO = {
    id: string
    username: string
    email: string
    displayName?: string | null
    status: 'ACTIVE' | 'SUSPENDED'
    createdAt?: string
    roles: string[]
}

export type AdminAuditDTO = {
    id: string
    actorUserId: string
    targetUserId: string
    actionCode: string
    roleCode?: string | null
    previousValue?: string | null
    newValue?: string | null
    reason: string
    createdAt: string
}

export const getAdminUsers = async (params: { q?: string; status?: 'ACTIVE' | 'SUSPENDED'; limit?: number } = {}) => {
    const response = await apiClient.get<AdminUserDTO[]>('/admin/users', { params })
    return response.data
}

export const updateAdminUserStatus = async (userId: string, status: 'ACTIVE' | 'SUSPENDED', reason: string) => {
    const response = await apiClient.patch<AdminUserDTO>(`/admin/users/${userId}/status`, { status, reason })
    return response.data
}

export const assignAdminManagedRole = async (userId: string, roleCode: string, reason: string) => {
    const response = await apiClient.post<AdminUserDTO>(`/admin/users/${userId}/roles`, { roleCode, reason })
    return response.data
}

export const revokeAdminManagedRole = async (userId: string, roleCode: string, reason: string) => {
    const response = await apiClient.delete<AdminUserDTO>(`/admin/users/${userId}/roles/${roleCode}`, { params: { reason } })
    return response.data
}

export const getAdminAudit = async (limit = 30) => {
    const response = await apiClient.get<AdminAuditDTO[]>('/admin/audit', { params: { limit } })
    return response.data
}
