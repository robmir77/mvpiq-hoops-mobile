// src/features/auth/hooks/useRolePermissions.ts

import { useContext } from 'react'
import { AuthContext } from '../context/AuthContext'
import { UserRole } from '../types/auth.types'

const ROLE_LABELS: Record<UserRole, string> = {
    [UserRole.ADMIN]: 'Amministratore',
    [UserRole.CREATOR]: 'Creator',
    [UserRole.GUEST]: 'Ospite',
    [UserRole.PLAYER]: 'Giocatore',
    [UserRole.SCOUT]: 'Scout',
    [UserRole.TRAINER]: 'Allenatore',
}

const ROLE_COLORS: Record<UserRole, string> = {
    [UserRole.ADMIN]: '#DC2626',
    [UserRole.CREATOR]: '#7C3AED',
    [UserRole.GUEST]: '#6B7280',
    [UserRole.PLAYER]: '#059669',
    [UserRole.SCOUT]: '#2563EB',
    [UserRole.TRAINER]: '#EA580C',
}

export const useRolePermissions = () => {
    const auth = useContext(AuthContext)
    const user = auth?.user
    const activeRole = auth?.activeRole ?? null

    const hasRole = (role: UserRole): boolean => user?.roles?.includes(role) || false
    const hasAnyRole = (roles: UserRole[]): boolean => roles.some(hasRole)
    const hasAllRoles = (roles: UserRole[]): boolean => roles.length > 0 && roles.every(hasRole)

    const canScout = (): boolean =>
        activeRole === UserRole.SCOUT || activeRole === UserRole.ADMIN || activeRole === UserRole.TRAINER
    const canTrain = (): boolean => activeRole === UserRole.TRAINER || activeRole === UserRole.ADMIN
    const canCreateContent = (): boolean => activeRole === UserRole.CREATOR || activeRole === UserRole.ADMIN
    const canManageUsers = (): boolean => activeRole === UserRole.ADMIN
    const canAccessAdminFeatures = (): boolean => activeRole === UserRole.ADMIN
    const canViewPlayerProfile = (): boolean =>
        hasAnyRole([UserRole.PLAYER, UserRole.SCOUT, UserRole.TRAINER, UserRole.ADMIN, UserRole.CREATOR])
    const canEditProfile = (profileId?: string): boolean =>
        user?.id === profileId || activeRole === UserRole.ADMIN

    const getRoleLabel = (): string => activeRole ? ROLE_LABELS[activeRole] : 'Sconosciuto'
    const getRoleColor = (): string => activeRole ? ROLE_COLORS[activeRole] : '#94A3B8'

    return {
        user,
        activeRole,
        hasRole,
        hasAnyRole,
        hasAllRoles,
        canScout,
        canTrain,
        canCreateContent,
        canManageUsers,
        canAccessAdminFeatures,
        canViewPlayerProfile,
        canEditProfile,
        getRoleLabel,
        getRoleColor,
        isAdmin: activeRole === UserRole.ADMIN,
        isPlayer: activeRole === UserRole.PLAYER,
        isScout: activeRole === UserRole.SCOUT,
        isTrainer: activeRole === UserRole.TRAINER,
        isCreator: activeRole === UserRole.CREATOR,
        isGuest: activeRole === UserRole.GUEST,
    }
}
