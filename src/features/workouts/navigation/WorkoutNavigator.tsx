import React from 'react'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import WorkoutHomeScreen from '../screens/WorkoutHomeScreen'
import WorkoutSetupScreen from '../screens/WorkoutSetupScreen'
import CalibrationScreen from '../screens/CalibrationScreen'
import WorkoutSessionScreen from '../screens/WorkoutSessionScreen'
import ShotChartScreen from '../screens/ShotChartScreen'
import StatsScreen from '../screens/StatsScreen'
import ManualWorkoutScreen from '../screens/ManualWorkoutScreen'
import ScoreboardScreen from '../screens/ScoreboardScreen'
import { CameraMode } from '../types/workouts.types'

export type WorkoutStackParamList = {
    WorkoutHome:    undefined
    WorkoutSetup:   undefined
    // cameraMode passed to Calibration and WorkoutSession for debug overlay
    Calibration:    { sessionId: string; cameraMode: CameraMode }
    WorkoutSession: { sessionId: string; cameraMode: CameraMode }
    ShotChart:      { sessionId: string; fromSession?: boolean }
    Stats:          { sessionId: string }
    ManualWorkout:  undefined
    Scoreboard:     undefined
}

const Stack = createNativeStackNavigator<WorkoutStackParamList>()

export default function WorkoutNavigator() {
    return (
        <Stack.Navigator
            screenOptions={{
                headerStyle: { backgroundColor: '#0b0f1a' },
                headerTintColor: '#fff',
                headerTitleStyle: { fontWeight: '700' },
                contentStyle: { backgroundColor: '#0b0f1a' },
            }}
        >
            <Stack.Screen
                name="WorkoutHome"
                component={WorkoutHomeScreen}
                options={{ title: 'Allenamenti Tiro' }}
            />
            <Stack.Screen
                name="WorkoutSetup"
                component={WorkoutSetupScreen}
                options={{ title: 'Nuovo Allenamento' }}
            />
            <Stack.Screen
                name="Calibration"
                component={CalibrationScreen}
                options={{ headerShown: false }}
            />
            <Stack.Screen
                name="WorkoutSession"
                component={WorkoutSessionScreen}
                options={{ headerShown: false }}
            />
            <Stack.Screen
                name="ShotChart"
                component={ShotChartScreen}
                options={{ title: 'Shot Chart' }}
            />
            <Stack.Screen name="ManualWorkout" component={ManualWorkoutScreen} options={{ title: 'Workout Manuale' }} />
            <Stack.Screen name="Scoreboard" component={ScoreboardScreen} options={{ title: 'Tabellone Partita' }} />
            <Stack.Screen
                name="Stats"
                component={StatsScreen}
                options={{ title: 'Statistiche' }}
            />
        </Stack.Navigator>
    )
}
