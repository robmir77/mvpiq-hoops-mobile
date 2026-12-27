import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { colors, spacing, radii, typography } from '@/shared/theme/colors'

interface Props {
    text?: string
    title?: string
    description?: string
    icon?: string
    actionLabel?: string
    onAction?: () => void
    variant?: 'screen' | 'card' | 'inline'
}

export const EmptyState: React.FC<Props> = ({
    text,
    title,
    description,
    icon,
    actionLabel,
    onAction,
    variant = 'inline',
}) => (
    <View style={[styles.container, styles[variant]]}>
        {icon ? <Text style={styles.icon}>{icon}</Text> : null}
        <Text style={styles.title}>{title || text || 'Nessun elemento'}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
        {actionLabel && onAction ? (
            <TouchableOpacity style={styles.action} onPress={onAction} accessibilityRole="button">
                <Text style={styles.actionText}>{actionLabel}</Text>
            </TouchableOpacity>
        ) : null}
    </View>
)

const styles = StyleSheet.create({
    container: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
    screen: { flex: 1, paddingVertical: spacing.xxl },
    card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.xl, marginBottom: spacing.lg },
    inline: { paddingVertical: spacing.xl },
    icon: { fontSize: 36, marginBottom: spacing.md },
    title: { color: colors.textPrimary, fontSize: typography.subtitle, fontWeight: '700', textAlign: 'center' },
    description: { color: colors.textSecondary, fontSize: typography.bodySmall, lineHeight: typography.lineBody, textAlign: 'center', marginTop: spacing.xs },
    action: { backgroundColor: colors.primary, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm + 2, borderRadius: radii.sm, marginTop: spacing.lg },
    actionText: { color: colors.textPrimary, fontSize: typography.bodySmall, fontWeight: '700' },
})
