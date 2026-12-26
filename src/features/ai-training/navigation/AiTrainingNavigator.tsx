// src/features/ai-training/navigation/AiTrainingNavigator.tsx

import React from 'react'
import { createNativeStackNavigator } from '@react-navigation/native-stack'

import AiTrainingGeneratorScreen from '../screens/AiTrainingGeneratorScreen'
import AiTrainingProgramScreen from '../screens/AiTrainingProgramScreen'
import AiTrainingCalendarScreen from '../screens/AiTrainingCalendarScreen'
import AiTrainingWorkoutScreen from '../screens/AiTrainingWorkoutScreen'
import AiTrainingDiaryScreen from '../screens/AiTrainingDiaryScreen'
import AssignedTrainingProgramsScreen from '@/features/training/screens/AssignedTrainingProgramsScreen'

const Stack = createNativeStackNavigator()

export default function AiTrainingNavigator() {
    return (
        <Stack.Navigator
            screenOptions={{
                headerStyle: { backgroundColor: '#0b0f1a' },
                headerTintColor: '#fff',
            }}
        >
            <Stack.Screen 
                name="AiTrainingGenerator" 
                component={AiTrainingGeneratorScreen} 
                options={{ title: 'AI Training Generator' }}
            />
            <Stack.Screen 
                name="AiTrainingProgram" 
                component={AiTrainingProgramScreen} 
                options={{ title: 'Training Program' }}
            />
            <Stack.Screen
                name="AiTrainingCalendar"
                component={AiTrainingCalendarScreen}
                options={{ title: 'Calendario allenamenti AI' }}
            />
            <Stack.Screen
                name="AiTrainingWorkout"
                component={AiTrainingWorkoutScreen}
                options={{ title: 'Allenamento guidato' }}
            />
            <Stack.Screen
                name="AiTrainingDiary"
                component={AiTrainingDiaryScreen}
                options={{ title: 'Diario allenamenti' }}
            />
            <Stack.Screen
                name="AssignedTrainingPrograms"
                component={AssignedTrainingProgramsScreen}
                options={{ title: 'Programmi assegnati' }}
            />
        </Stack.Navigator>
    )
}
