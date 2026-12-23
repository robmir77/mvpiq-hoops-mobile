// src/shared/api/apiClient.ts

import axios from 'axios'
import { clearAuth, loadAuth } from '@/shared/storage/authStorage'
import { API_BASE_URL } from '@/config/appConfig'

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
                const session = await loadAuth()
                token = session.token?.trim() || null
                if (config.url?.includes('/navigation/sections') && session.user) {
                    const user = session.user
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
            await clearAuth().catch(() => {})
        }
        return Promise.reject(error)
    }
)

export default apiClient
