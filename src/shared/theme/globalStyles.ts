import { StyleSheet } from 'react-native'
import { colors, spacing, radii, typography } from './colors'

export const globalStyles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
        padding: spacing.xl,
    },

    sectionTitle: {
        color: colors.primary,
        fontSize: typography.subtitle,
        fontWeight: 'bold',
        marginTop: spacing.xl,
        marginBottom: spacing.sm + 2,
    },

    label: {
        color: colors.textPrimary,
        marginBottom: spacing.xs + 1,
        marginTop: spacing.lg,
    },

    input: {
        backgroundColor: colors.card,
        color: colors.textPrimary,
        padding: spacing.md,
        borderRadius: radii.sm,
    },

    button: {
        backgroundColor: colors.primary,
        padding: spacing.lg,
        borderRadius: radii.md,
        alignItems: 'center',
        marginBottom: 10,
    },

    buttonText: {
        color: colors.textPrimary,
        fontWeight: '600',
        fontSize: typography.body,
    },
})