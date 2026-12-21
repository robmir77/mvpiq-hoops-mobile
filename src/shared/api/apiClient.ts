// src/shared/api/apiClient.ts

import axios from 'axios'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { API_BASE_URL } from '@/config/appConfig'

// Keep these keys aligned with src/shared/storage/authStorage.ts.
const TOKEN_KEY = 'auth_token'
const USER_KEY = 'auth_user'

const apiClient = axios.create({
    baseURL: `${API_BASE_URL}/api`,
    timeout: 15000,
})

apiClient.interceptors.request.use(
    async (config) => {
        const method      = (config.method ?? 'get').toUpperCase()
        const isDelete    = method === 'DELETE'
        const isMultipart = config.data instanceof FormData

        // Read the same token key used by saveAuth/loadAuth.
        let token: string | null = null
        const publicRoutes = ['/auth/login', '/auth/register']
        const isPublic = publicRoutes.some(r => config.url?.includes(r))
        if (!isPublic) {
            try {
                const raw = await AsyncStorage.getItem(TOKEN_KEY)
                token = typeof raw === 'string' && raw.trim() ? raw.trim() : null
            } catch (_) {}
        }

        if (isMultipart) {
            // For FormData: leave Content-Type untouched so axios adds the boundary.
            if (token) {
                config.headers.set('Authorization', `Bearer ${token}`)
            } else {
                config.headers.delete('Authorization')
            }
        } else {
            // Rebuild headers as a clean plain object (Axios 1.x + React Native).
            const clean: Record<string, string> = {}
            if (!isDelete) clean['Content-Type'] = 'application/json'
            if (token) clean['Authorization'] = `Bearer ${token}`
            config.headers = new axios.AxiosHeaders(clean)
        }

        return config
    },
    (error) => Promise.reject(error)
)

apiClient.interceptors.response.use(
    (response) => response,
    async (error) => {
        if (error?.response?.status === 401) {
            await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]).catch(() => {})
        }
        return Promise.reject(error)
    }
)

export default apiClient
