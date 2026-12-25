// src/features/auth/api/auth.ts

import apiClient from '@/shared/api/apiClient'
import { clearAuth, saveToken } from '@/shared/storage/authStorage'
import { LoginResponse, RegisterRequest, UserRole } from '../types/auth.types'

export const login = async (
    email: string,
    password: string
): Promise<LoginResponse> => {
    try {
        const response = await apiClient.post('/auth/login', {
            email,
            password,
        })

        const data = response.data

        // 🔥 Convert single role to roles array for backward compatibility
        const loginData = data.data
        if (loginData.role && !loginData.roles) {
            loginData.roles = [loginData.role]
        }

        return loginData
    } catch (error: any) {
        console.error(
            'Errore login:',
            error?.response?.data || error.message
        )

        if (error?.response?.status === 403) {
            throw new Error('Verifica il tuo indirizzo email prima di accedere.')
        }
        throw new Error(
            error?.response?.data?.message || 'Credenziali errate'
        )
    }
}

export const register = async (
    username: string,
    email: string,
    password: string,
    displayName: string | undefined,
    birthDate: string
): Promise<LoginResponse> => {
    try {
        const response = await apiClient.post('/auth/register', {
            username,
            email,
            password,
            displayName,
            birthDate,
        })

        const data = response.data

        // 🔥 VERIFICA PRESENZA TOKEN
        if (!data.data?.token) {
            console.log('⚠️ Token non presente nella risposta di registrazione')
            // Rimuove il salvataggio automatico del token e restituisce i dati
            return data.data
        }

        return data.data
    } catch (error: any) {
        console.error(
            'Errore registrazione:',
            error?.response?.data || error.message
        )

        const status = error?.response?.status
        const serverMessage = error?.response?.data?.message
            || error?.response?.data?.error
            || error?.response?.data?.details

        if (status === 409) {
            throw new Error('Email o username già in uso. Verifica i dati oppure accedi.')
        }
        if (status === 503) {
            throw new Error('Il servizio email non è ancora configurato. La registrazione sarà disponibile appena attivato.')
        }
        if (status === 400) {
            throw new Error('I dati inseriti non sono validi. Controlla username, email e password.')
        }

        throw new Error(serverMessage || 'Registrazione fallita')
    }
}

const authActionError = (error: any, fallback: string): Error => {
    const status = error?.response?.status
    if (status === 503) return new Error('Il servizio email non è ancora configurato. Riprova più tardi.')
    if (status === 401) return new Error('Codice non valido o scaduto.')
    return new Error(error?.response?.data?.message || fallback)
}

export const verifyEmail = async (email: string, code: string): Promise<void> => {
    try {
        await apiClient.post('/auth/verify-email', { email: email.trim().toLowerCase(), code })
    } catch (error: any) {
        throw authActionError(error, 'Verifica email non riuscita.')
    }
}

export const resendVerification = async (email: string): Promise<void> => {
    try {
        await apiClient.post('/auth/resend-verification', { email: email.trim().toLowerCase() })
    } catch (error: any) {
        throw authActionError(error, 'Invio del codice non riuscito.')
    }
}

export const requestPasswordReset = async (email: string): Promise<void> => {
    try {
        await apiClient.post('/auth/password/forgot', { email: email.trim().toLowerCase() })
    } catch (error: any) {
        throw authActionError(error, 'Richiesta di recupero non riuscita.')
    }
}

export const resetPassword = async (email: string, code: string, newPassword: string): Promise<void> => {
    try {
        await apiClient.post('/auth/password/reset', {
            email: email.trim().toLowerCase(),
            code,
            newPassword,
        })
    } catch (error: any) {
        throw authActionError(error, 'Reimpostazione della password non riuscita.')
    }
}

export const refreshAccessToken = async (): Promise<string> => {
    try {
        const response = await apiClient.post('/auth/refresh')
        const newToken = response.data?.data?.token
        
        if (newToken) {
            await saveToken(newToken)
            return newToken
        }
        
        throw new Error('Refresh token non valido')
    } catch (error: any) {
        console.error('Errore refresh token:', error)
        // Se il refresh fallisce, rimuovi il token
        await logout()
        throw new Error('Sessione scaduta - Effettua nuovamente il login')
    }
}

export const logout = async (): Promise<void> => {
    try {
        // Chiama logout sul backend se disponibile
        try {
            await apiClient.post('/auth/logout')
        } catch (error) {
            console.log('Logout backend non disponibile o già scaduto')
        }
        
        // Always clear the local session, including the canonical token key.
        await clearAuth()
    } catch (error) {
        console.error('Errore durante il logout:', error)
        // Forza la rimozione anche in caso di errore
        await clearAuth()
        throw new Error('Logout fallito')
    }
}