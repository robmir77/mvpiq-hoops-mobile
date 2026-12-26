// src/features/notifications/hooks/useFirebaseNotifications.ts

import { useEffect, useContext } from 'react'
import { Alert, Platform } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { useRegisterDeviceToken } from './useDeviceToken'
import FirebaseService from '../services/FirebaseService'
import { DevicePlatform } from '../types/notifications.types'

export const useFirebaseNotifications = () => {
    const navigation = useNavigation<any>()
    const auth = useContext(AuthContext)
    const registerTokenMutation = useRegisterDeviceToken()

    useEffect(() => {
        if (!auth?.user?.id) return

        const userId = auth.user.id

        const initializeNotifications = async () => {
            try {
                console.log('🔥 Inizializzazione notifiche Firebase...')

                // Inizializza il servizio Firebase
                await FirebaseService.initialize(userId)

                // Ottieni e registra il token
                const token = await FirebaseService.getFCMToken()
                if (token) {
                    const platform = Platform.OS === 'ios' ? DevicePlatform.IOS : DevicePlatform.ANDROID
                    
                    registerTokenMutation.mutate({
                        token,
                        platform
                    })
                }

                // Ascolta i messaggi in foreground
                const unsubscribeForeground = FirebaseService.onForegroundMessage((message) => {
                    console.log('📨 Messaggio ricevuto in foreground:', message)
                    Alert.alert(
                        message.notification?.title ?? 'Promemoria MVPiQ',
                        message.notification?.body ?? 'Hai una nuova notifica.',
                        [
                            { text: 'Apri', onPress: () => handleNotificationNavigation(message) },
                            { text: 'Chiudi', style: 'cancel' },
                        ]
                    )
                })

                // Ascolta le notifiche aperte da background
                const unsubscribeOpened = FirebaseService.onNotificationOpenedApp((message) => {
                    console.log('📲 Notifica aperta da background:', message)
                    handleNotificationNavigation(message)
                })

                // Controlla se l'app è stata aperta da una notifica
                const initialNotification = await FirebaseService.getInitialNotification()
                if (initialNotification) {
                    handleNotificationNavigation(initialNotification)
                }

                // Ascolta i refresh del token
                const unsubscribeTokenRefresh = FirebaseService.onTokenRefresh((newToken) => {
                    console.log('🔄 Token refreshed, ri-registro...')
                    const platform = Platform.OS === 'ios' ? DevicePlatform.IOS : DevicePlatform.ANDROID
                    
                    registerTokenMutation.mutate({
                        token: newToken,
                        platform
                    })
                })

                return () => {
                    unsubscribeForeground()
                    unsubscribeOpened()
                    unsubscribeTokenRefresh()
                }
            } catch (error) {
                console.error('❌ Errore inizializzazione notifiche Firebase:', error)
            }
        }

        initializeNotifications()
        
        // useEffect non può restituire una Promise come cleanup
        // Il cleanup è gestito internamente nella funzione
        return undefined
    }, [auth?.user?.id, registerTokenMutation])

    const handleNotificationNavigation = (message: any) => {
        // Gestisci la navigazione basata sul tipo di notifica
        const data = message.data || {}
        const type = data.type

        console.log('🧭 Navigazione per tipo notifica:', type)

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
                // Naviga alla schermata Notifiche di default
                navigation.navigate('notifications')
        }
    }

    return {
        isInitialized: !!auth?.user?.id,
        isRegistering: registerTokenMutation.isPending
    }
}
