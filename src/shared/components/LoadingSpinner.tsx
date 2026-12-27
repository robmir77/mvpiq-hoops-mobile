// src/shared/components/LoadingSpinner.tsx

import React from 'react'
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native'
import { colors, spacing, typography } from '@/shared/theme/colors'

interface Props {
    size?: 'small' | 'large'
    color?: string
    text?: string
    fullscreen?: boolean
}

export const LoadingSpinner: React.FC<Props> = ({
    size = 'large',
    color = colors.primary,
    text,
    fullscreen = false,
}) => {
    const containerStyle = fullscreen ? styles.fullscreenContainer : styles.container

    return (
        <View style={containerStyle}>
            <ActivityIndicator size={size} color={color} />
            {text && <Text style={styles.text}>{text}</Text>}
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.lg,
    },
    fullscreenContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.background,
    },
    text: {
        marginLeft: spacing.md,
        color: colors.textPrimary,
        fontSize: typography.body
    },
})
