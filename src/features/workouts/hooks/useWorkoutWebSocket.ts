import { useEffect, useRef, useState, useCallback } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { RealtimeStats } from '../types/workouts.types'
import { API_BASE_URL } from '@/config/appConfig'

type WsStatus = 'connecting' | 'connected' | 'disconnected' | 'error'

export const useWorkoutWebSocket = (sessionId: string | null, _userId: string | null) => {
    const ws = useRef<WebSocket | null>(null)
    const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const [stats, setStats] = useState<RealtimeStats | null>(null)
    const [status, setStatus] = useState<WsStatus>('disconnected')
    const reconnectAttempts = useRef(0)
    const MAX_RECONNECT = 3

    const connect = useCallback(async () => {
        if (!sessionId) return

        const token = (await AsyncStorage.getItem('auth_token'))?.trim()
        if (!token) {
            setStatus('error')
            return
        }

        const wsBase = API_BASE_URL.replace(/^http/, 'ws')
        const url = `${wsBase}/api/workouts/live/${sessionId}`

        setStatus('connecting')
        // React Native supports custom headers on the WebSocket handshake.
        // Never put bearer tokens or user IDs in the URL.
        const NativeWebSocket = WebSocket as any
        const socket = new NativeWebSocket(url, undefined, {
            headers: { Authorization: `Bearer ${token}` },
        }) as WebSocket
        ws.current = socket

        socket.onopen = () => {
            setStatus('connected')
            reconnectAttempts.current = 0
        }

        socket.onmessage = (event) => {
            try {
                const data: RealtimeStats = JSON.parse(event.data)
                setStats(prev => {
                    if (
                        prev?.shotCount === data.shotCount &&
                        prev?.fieldGoalPercentage === data.fieldGoalPercentage &&
                        prev?.shotStreak === data.shotStreak &&
                        prev?.releaseAngleAvg === data.releaseAngleAvg &&
                        prev?.releaseVelocityAvg === data.releaseVelocityAvg
                    ) return prev
                    return data
                })
            } catch {
                // Ignore non-JSON messages.
            }
        }

        socket.onclose = () => {
            setStatus('disconnected')
            if (reconnectAttempts.current < MAX_RECONNECT) {
                const delay = 1000 * Math.pow(2, reconnectAttempts.current)
                reconnectAttempts.current++
                reconnectTimer.current = setTimeout(() => { void connect() }, delay)
            }
        }

        socket.onerror = () => setStatus('error')
    }, [sessionId])

    const disconnect = useCallback(() => {
        if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
        reconnectAttempts.current = MAX_RECONNECT
        ws.current?.close()
        ws.current = null
        setStatus('disconnected')
    }, [])

    useEffect(() => {
        reconnectAttempts.current = 0
        if (sessionId) void connect()
        return () => disconnect()
    }, [sessionId, connect, disconnect])

    return { stats, status, disconnect }
}
