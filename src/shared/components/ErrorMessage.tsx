// src/shared/components/ErrorMessage.tsx

import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { AppButton } from '@/shared/components/AppButton'
import { colors, spacing, typography } from '@/shared/theme/colors'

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
                <AppButton label={retryText} onPress={onRetry} size="small" fullWidth={false} />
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
})
