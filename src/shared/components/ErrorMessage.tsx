// src/shared/components/ErrorMessage.tsx

import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { colors, spacing, radii, typography } from '@/shared/theme/colors'

interface Props {
    message: string
    onRetry?: () => void
    retryText?: string
    icon?: string
}

export const ErrorMessage: React.FC<Props> = ({
    message,
    onRetry,
    retryText = 'Riprova',
    icon = '⚠️',
}) => {
    return (
        <View style={styles.container}>
            <Text style={styles.icon}>{icon}</Text>
            <Text style={styles.message}>{message}</Text>
            {onRetry && (
                <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
                    <Text style={styles.retryText}>{retryText}</Text>
                </TouchableOpacity>
            )}
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
        backgroundColor: colors.background,
    },
    icon: {
        fontSize: 40,
        marginBottom: spacing.lg,
    },
    message: {
        fontSize: typography.body,
        color: colors.error,
        textAlign: 'center',
        marginBottom: spacing.xl,
        lineHeight: typography.lineBody,
    },
    retryButton: {
        backgroundColor: colors.primary,
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.sm + 2,
        borderRadius: radii.sm,
    },
    retryText: {
        color: colors.textPrimary,
        fontWeight: 'bold',
        fontSize: typography.body,
    },
})
