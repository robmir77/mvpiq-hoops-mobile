// src/features/notifications/services/FirebaseService.ts

import messaging from '@react-native-firebase/messaging'
import { PermissionsAndroid, Platform } from 'react-native'

export class FirebaseService {
    private static instance: FirebaseService

    static getInstance(): FirebaseService {
        if (!FirebaseService.instance) {
            FirebaseService.instance = new FirebaseService()
        }
        return FirebaseService.instance
    }

    async requestPermissions(): Promise<boolean> {
        try {
            if (Platform.OS === 'android') {
                // Android 13+ richiede il permesso runtime POST_NOTIFICATIONS.
                if (Number(Platform.Version) < 33) return true
                const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
                if (await PermissionsAndroid.check(permission)) return true
                const result = await PermissionsAndroid.request(permission)
                return result === PermissionsAndroid.RESULTS.GRANTED
            }

            if (Platform.OS === 'ios') {
                const authStatus = await messaging().requestPermission()
                return authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
                    authStatus === messaging.AuthorizationStatus.PROVISIONAL
            }

            return false
        } catch (error) {
            console.error('❌ Errore richiesta permessi notifiche:', error)
            return false
        }
    }

    async getFCMToken(): Promise<string | null> {
        try {
            const enabled = await this.requestPermissions()
            if (!enabled) {
                console.log('⚠️ Permessi notifiche non concessi: registrazione push sospesa')
                return null
            }

            const token = await messaging().getToken()
            // Il token è una credenziale del dispositivo: non deve finire nei log.
            return token || null
        } catch (error) {
            console.error('❌ Errore ottenimento FCM token:', error)
            return null
        }
    }

    onTokenRefresh(callback: (token: string) => void): () => void {
        return messaging().onTokenRefresh(callback)
    }

    onForegroundMessage(callback: (message: any) => void): () => void {
        return messaging().onMessage(callback)
    }

    onNotificationOpenedApp(callback: (message: any) => void): () => void {
        return messaging().onNotificationOpenedApp(callback)
    }

    async getInitialNotification(): Promise<any> {
        try {
            return await messaging().getInitialNotification()
        } catch (error) {
            console.error('❌ Errore ottenimento notifica iniziale:', error)
            return null
        }
    }

    async initialize(): Promise<void> {
        try {
            // iOS richiede la registrazione esplicita del device se l'autoregistrazione è disabilitata.
            if (Platform.OS === 'ios' && !messaging().isDeviceRegisteredForRemoteMessages) {
                await messaging().registerDeviceForRemoteMessages()
            }
        } catch (error) {
            console.error('❌ Errore inizializzazione Firebase Service:', error)
            throw error
        }
    }
}

export default FirebaseService.getInstance()
