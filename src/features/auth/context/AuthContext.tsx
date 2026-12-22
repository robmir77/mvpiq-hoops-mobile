import React, { createContext, useState, useEffect } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { logout } from '../api/auth'
import { loadAuth, saveAuth } from '@/shared/storage/authStorage'
import { AuthContextType, User, UserRole } from '../types/auth.types'
import { useQueryClient } from '@tanstack/react-query'

export const AuthContext = createContext<AuthContextType | null>(null)

const normalizeUser = (user: User | null): User | null => {
    if (!user) return null
    const roles = user.roles?.length ? user.roles : user.role ? [user.role] : []
    const activeRole = user.activeRole && roles.includes(user.activeRole)
        ? user.activeRole
        : roles.includes(UserRole.PLAYER) ? UserRole.PLAYER : roles[0]
    return { ...user, roles, activeRole }
}

export const AuthProvider = ({ children }: any) => {
    const [user, setUserState] = useState<User | null>(null)
    const [activeRole, setActiveRoleState] = useState<UserRole | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const queryClient = useQueryClient()

    useEffect(() => {
        const loadUser = async () => {
            try {
                const { user: savedUser, token } = await loadAuth()
                const normalized = normalizeUser(savedUser)
                setUserState(normalized)
                setActiveRoleState(normalized?.activeRole ?? null)
                if (normalized && token && normalized.activeRole !== savedUser?.activeRole) {
                    await saveAuth(token, normalized)
                }
            } catch (error) {
                console.error('Error loading user:', error)
            } finally {
                setIsLoading(false)
            }
        }
        loadUser()
    }, [])

    const handleSetUser = (nextUser: User | null) => {
        const normalized = normalizeUser(nextUser)
        setUserState(normalized)
        setActiveRoleState(normalized?.activeRole ?? null)
    }

    const handleSetActiveRole = async (role: UserRole) => {
        if (!user || !user.roles?.includes(role) || role === activeRole) return

        const updatedUser = { ...user, activeRole: role }
        // Persist before changing context so the next API request sends the same role.
        const token = await AsyncStorage.getItem('auth_token')
        if (token) await saveAuth(token, updatedUser)
        setUserState(updatedUser)
        setActiveRoleState(role)
        await queryClient.invalidateQueries({ queryKey: ['navigation-sections'] })
    }

    const handleLogout = async () => {
        try {
            queryClient.clear()
            await logout()
            setUserState(null)
            setActiveRoleState(null)
        } catch (error) {
            console.error('Logout failed:', error)
        }
    }

    return (
        <AuthContext.Provider value={{
            user,
            activeRole,
            setUser: handleSetUser,
            setActiveRole: handleSetActiveRole,
            logout: handleLogout,
            isLoading,
        }}>
            {children}
        </AuthContext.Provider>
    )
}
