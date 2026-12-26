// src/features/notifications/hooks/useFirebaseNotifications.ts

import { useEffect, useState, useContext } from 'react'
import { Alert, Platform } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { registerDeviceToken } from '../api/device-token.api'
import FirebaseService from '../services/FirebaseService'
import { DevicePlatform } from '../types/notifications.types'

export const useFirebaseNotifications = () => {
    const navigation = useNavigation<any>()
    const auth = useContext(AuthContext)
    const userId = auth?.user?.id
    const [isInitialized, setIsInitialized] = useState(false)
    const [isRegistering, setIsRegistering] = useState(false)

    useEffect(() => {
        if (!userId) {
            setIsInitialized(false)
            return
        }

        let cancelled = false
        const unsubscribers: Array<() => void> = []
        const platform = Platform.OS === 'ios' ? DevicePlatform.IOS : DevicePlatform.ANDROID

        const registerToken = async (token: string) => {
            if (!token || cancelled) return
            try {
                await registerDeviceToken({ token, platform })
            } catch (error) {
                if (!cancelled) console.error('❌ Errore registrazione device token:', error)
            }
        }

        const initializeNotifications = async () => {
            setIsRegistering(true)
            setIsInitialized(false)
            try {
                await FirebaseService.initialize()
                if (cancelled) return

                const token = await FirebaseService.getFCMToken()
                if (cancelled) return
                if (token) await registerToken(token)
                if (cancelled) return

                // Foreground: mostra un avviso in-app, senza perdere il payload di navigazione.
                unsubscribers.push(FirebaseService.onForegroundMessage((message) => {
                    Alert.alert(
                        message.notification?.title ?? 'Promemoria MVPiQ',
                        message.notification?.body ?? 'Hai una nuova notifica.',
                        [
                            { text: 'Apri', onPress: () => handleNotificationNavigation(message) },
                            { text: 'Chiudi', style: 'cancel' },
                        ]
                    )
                }))

                // Background: il tap apre direttamente il contenuto relativo.
                unsubscribers.push(FirebaseService.onNotificationOpenedApp((message) => {
                    handleNotificationNavigation(message)
                }))

                // Il listener viene installato prima di consumare la notifica cold-start.
                const initialNotification = await FirebaseService.getInitialNotification()
                if (!cancelled && initialNotification) {
                    handleNotificationNavigation(initialNotification)
                }
                if (cancelled) return

                unsubscribers.push(FirebaseService.onTokenRefresh((newToken) => {
                    void registerToken(newToken)
                }))
                setIsInitialized(true)
            } catch (error) {
                if (!cancelled) console.error('❌ Errore inizializzazione notifiche Firebase:', error)
            } finally {
                if (!cancelled) setIsRegistering(false)
            }
        }

        void initializeNotifications()

        return () => {
            cancelled = true
            unsubscribers.forEach(unsubscribe => unsubscribe())
        }
    }, [userId, navigation])

    const handleNotificationNavigation = (message: any) => {
        const data = message.data || {}
        const type = data.type

        switch (type) {
            case 'TRAINING_PROGRAM_GENERATED':
                navigation.navigate('ai_training_tools', {
                    screen: 'AiTrainingProgram',
                    params: { programId: data.programId }
                })
                break
            case 'TRAINING_REMINDER':
                if (data.sessionId) {
                    navigation.navigate('ai_training_tools', { screen: 'AiTrainingCalendar', params: { sessionId: data.sessionId, scheduledAt: data.scheduledAt } })
                } else if (data.programId) {
                    navigation.navigate('ai_training_tools', {
                        screen: 'AiTrainingProgram',
                        params: { programId: data.programId }
                    })
                } else {
                    navigation.navigate('player_workouts')
                }
                break
            case 'GOAL_ACHIEVED':
                navigation.navigate('player_goals')
                break
            case 'EVENT_INVITATION':
            case 'EVENT_WAITLIST_PROMOTED':
                if (data.eventId) navigation.navigate('player_events', { screen: 'EventDetail', params: { id: data.eventId } })
                else navigation.navigate('player_events')
                break
            case 'EVENT_CANCELLED':
                navigation.navigate('player_events')
                break
            case 'FRIEND_REQUEST':
            case 'FRIEND_REQUEST_ACCEPTED':
                navigation.navigate('Main', { screen: 'player_friends' })
                break
            case 'TEAM_MATCH_REPORT':
                navigation.navigate('Main', { screen: 'organizations_teams' })
                break
            case 'PROFILE_UPDATED':
                navigation.navigate('profile')
                break
            default:
                navigation.navigate('notifications')
        }
    }

    return { isInitialized, isRegistering }
}
