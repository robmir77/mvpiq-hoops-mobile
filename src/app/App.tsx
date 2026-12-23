import { useEffect, useState } from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { View, Text, ActivityIndicator } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import AppNavigator from '@/app/navigation/AppNavigator'
import AppProviders from '@/app/providers/AppProviders'
import { preloadModelAssets } from '@/vision/yoloModels'
import { useKeepAlive } from '@/shared/api/keepAliveService'

export default function App() {
    const [assetsLoaded, setAssetsLoaded] = useState(false)
    const { start: startKeepAlive, stop: stopKeepAlive } = useKeepAlive()

    useEffect(() => {
        preloadModelAssets().then(() => {
            setAssetsLoaded(true)
        }).catch(error => {
            console.error('[App] Failed to preload model assets:', error)
            setAssetsLoaded(true) // Continue anyway to not block the app
        })
    }, [])

    useEffect(() => {
        if (assetsLoaded) {
            startKeepAlive()
        }
        return () => {
            stopKeepAlive()
        }
    }, [assetsLoaded, startKeepAlive, stopKeepAlive])

    return (
        <SafeAreaProvider>
            {!assetsLoaded ? (
                <View style={{ flex: 1, backgroundColor: '#0b0f1a', justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator size="large" color="#ffffff" />
                    <Text style={{ color: '#ffffff', marginTop: 16 }}>Caricamento Modelli AI...</Text>
                </View>
            ) : (
                <AppProviders>
                    <NavigationContainer>
                        <AppNavigator />
                    </NavigationContainer>
                </AppProviders>
            )}
        </SafeAreaProvider>
    )
}