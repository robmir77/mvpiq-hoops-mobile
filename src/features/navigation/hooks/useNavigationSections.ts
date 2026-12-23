// src/features/navigation/hooks/useNavigationSections.ts

import { useContext } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getNavigationSections, checkSectionAccess } from '../api/navigation.api'
import { NavigationSection } from '@/features/auth/types/auth.types'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { isAuthError, isPermissionError } from '@/shared/utils/errorHandler'

export const useNavigationSections = () => {
    const queryClient = useQueryClient()
    const auth = useContext(AuthContext)
    const userId = auth?.user?.id ?? null
    const activeRole = auth?.activeRole ?? null

    const {
        data: navigationData,
        isLoading,
        isError,
        error,
        refetch,
    } = useQuery({
        queryKey: ['navigation-sections', userId, activeRole],
        queryFn: async () => {
            try {
                return await getNavigationSections()
            } catch (err: any) {
                console.error('Errore caricamento navigazione:', err)
                throw err
            }
        },
        enabled: !!userId && !!activeRole,
        staleTime: 5 * 60 * 1000,
        retry: (failureCount, error: any) => {
            if (isAuthError(error) || isPermissionError(error)) return false
            return failureCount < 1
        },
    })

    const sections: NavigationSection[] = navigationData?.data || []

    // ai_training_tools duplicates trainer_ai: keep a single entry for AI Training.
    const getAccessibleSections = (): NavigationSection[] =>
        sections
            .filter(section =>
                section.accessible &&
                section.id !== 'ai_training_tools'
            )
            .sort((a, b) => a.sortOrder - b.sortOrder)

    const hasSectionAccess = async (sectionId: string): Promise<boolean> => {
        try {
            const cachedSection = sections.find(section => section.id === sectionId)
            if (cachedSection) return cachedSection.accessible
            const response = await checkSectionAccess(sectionId)
            return response.data
        } catch (error) {
            console.error(`Errore verifica accesso sezione ${sectionId}:`, error)
            return false
        }
    }

    const invalidateNavigation = () => {
        queryClient.invalidateQueries({ queryKey: ['navigation-sections', userId, activeRole] })
    }

    return {
        sections,
        accessibleSections: getAccessibleSections(),
        isLoading: !!userId && !!activeRole ? isLoading : false,
        isError,
        error,
        refetch,
        hasSectionAccess,
        invalidateNavigation,
    }
}
