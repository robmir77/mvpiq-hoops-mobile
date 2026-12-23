// src/shared/api/apiClient.ts

import axios from 'axios'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { API_BASE_URL } from '@/config/appConfig'

const TOKEN_KEY = 'auth_token'
const USER_KEY = 'auth_user'

const apiClient = axios.create({
    baseURL: `${API_BASE_URL}/api`,
    timeout: 15000,
})

apiClient.interceptors.request.use(
    async (config) => {
        const method = (config.method ?? 'get').toUpperCase()
        const isDelete = method === 'DELETE'
        const isMultipart = config.data instanceof FormData
        const publicRoutes = ['/auth/login', '/auth/register']
        const isPublic = publicRoutes.some(route => config.url?.includes(route))

        let token: string | null = null
        let activeRole: string | null = null
        if (!isPublic) {
            try {
                const [storedToken, storedUser] = await AsyncStorage.multiGet([TOKEN_KEY, USER_KEY])
                token = storedToken[1]?.trim() || null
                if (config.url?.includes('/navigation/sections') && storedUser[1]) {
                    const user = JSON.parse(storedUser[1])
                    activeRole = user.activeRole || user.role || user.roles?.[0] || null
                }
            } catch (_) {}
        }

        if (isMultipart) {
            if (token) config.headers.set('Authorization', `Bearer ${token}`)
            else config.headers.delete('Authorization')
        } else {
            const clean: Record<string, string> = {}
            if (!isDelete) clean['Content-Type'] = 'application/json'
            if (token) clean['Authorization'] = `Bearer ${token}`
            if (activeRole) clean['X-Active-Role'] = activeRole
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
            await AsyncStorage.multiRemove([TOKEN_KEY, 'token', USER_KEY]).catch(() => {})
        }
        return Promise.reject(error)
    }
)

export default apiClient
