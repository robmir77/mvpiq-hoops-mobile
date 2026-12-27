// src/shared/components/CustomAlert.tsx

import React from 'react'
import { colors as themeColors, spacing, radii, typography } from '@/shared/theme/colors'
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    StyleSheet,
    Dimensions,
} from 'react-native'

interface CustomAlertProps {
    visible: boolean
    title: string
    message: string
    type?: 'success' | 'error' | 'warning' | 'info'
    onConfirm?: () => void
    onCancel?: () => void
    confirmText?: string
    cancelText?: string
    showCancel?: boolean
}

const { width: screenWidth } = Dimensions.get('window')

export const CustomAlert: React.FC<CustomAlertProps> = ({
    visible,
    title,
    message,
    type = 'info',
    onConfirm,
    onCancel,
    confirmText = 'OK',
    cancelText = 'Annulla',
    showCancel = false,
}) => {
    const getColors = () => {
        switch (type) {
            case 'success':
                return {
                    background: themeColors.success,
                    border: themeColors.successBorder,
                    icon: '✅',
                }
            case 'error':
                return {
                    background: themeColors.error,
                    border: themeColors.errorBorder,
                    icon: '❌',
                }
            case 'warning':
                return {
                    background: themeColors.warning,
                    border: themeColors.warningBorder,
                    icon: '⚠️',
                }
            default:
                return {
                    background: themeColors.info,
                    border: themeColors.infoBorder,
                    icon: 'ℹ️',
                }
        }
    }

    const colors = getColors()

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="fade"
            onRequestClose={onCancel}
        >
            <View style={styles.overlay}>
                <View style={styles.alertContainer}>
                    {/* Header */}
                    <View style={[styles.header, { borderLeftColor: colors.background }]}>
                        <Text style={styles.icon}>{colors.icon}</Text>
                        <Text style={styles.title}>{title}</Text>
                    </View>

                    {/* Body */}
                    <View style={styles.body}>
                        <Text style={styles.message}>{message}</Text>
                    </View>

                    {/* Actions */}
                    <View style={styles.actions}>
                        {showCancel && (
                            <TouchableOpacity
                                style={[styles.button, styles.cancelButton]}
                                onPress={onCancel}
                            >
                                <Text style={styles.cancelButtonText}>{cancelText}</Text>
                            </TouchableOpacity>
                        )}
                        <TouchableOpacity
                            style={[styles.button, styles.confirmButton, { backgroundColor: colors.background }]}
                            onPress={onConfirm}
                        >
                            <Text style={styles.confirmButtonText}>{confirmText}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    )
}

// Hook per gestire l'alert
export const useCustomAlert = () => {
    const [alert, setAlert] = React.useState<{
        visible: boolean
        title: string
        message: string
        type?: 'success' | 'error' | 'warning' | 'info'
        onConfirm?: () => void
        onCancel?: () => void
        confirmText?: string
        cancelText?: string
        showCancel?: boolean
    }>({
        visible: false,
        title: '',
        message: '',
    })

    const showAlert = (options: Omit<typeof alert, 'visible'>) => {
        setAlert({ ...options, visible: true })
    }

    const hideAlert = () => {
        setAlert(prev => ({ ...prev, visible: false }))
    }

    const showSuccess = (title: string, message: string, onConfirm?: () => void) => {
        showAlert({
            title,
            message,
            type: 'success',
            onConfirm: () => {
                onConfirm?.()
                hideAlert()
            },
        })
    }

    const showError = (title: string, message: string, onConfirm?: () => void) => {
        showAlert({
            title,
            message,
            type: 'error',
            onConfirm: () => {
                onConfirm?.()
                hideAlert()
            },
        })
    }

    const showWarning = (title: string, message: string, onConfirm?: () => void, onCancel?: () => void) => {
        showAlert({
            title,
            message,
            type: 'warning',
            showCancel: true,
            onConfirm: () => {
                onConfirm?.()
                hideAlert()
            },
            onCancel: () => {
                onCancel?.()
                hideAlert()
            },
        })
    }

    const showInfo = (title: string, message: string, onConfirm?: () => void) => {
        showAlert({
            title,
            message,
            type: 'info',
            onConfirm: () => {
                onConfirm?.()
                hideAlert()
            },
        })
    }

    return {
        alert,
        showAlert,
        hideAlert,
        showSuccess,
        showError,
        showWarning,
        showInfo,
    }
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: themeColors.overlay,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
    },
    alertContainer: {
        backgroundColor: themeColors.card,
        borderRadius: radii.lg,
        width: Math.min(screenWidth - 40, 400),
        maxWidth: '100%',
        borderWidth: 1,
        borderColor: themeColors.cardBorder,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.xl,
        gap: spacing.md,
        backgroundColor: themeColors.cardElevated,
        borderLeftWidth: 4,
        borderBottomWidth: 1,
        borderBottomColor: themeColors.cardBorder,
    },
    icon: {
        fontSize: typography.title,
    },
    title: {
        fontSize: typography.subtitle,
        fontWeight: '700',
        color: themeColors.textPrimary,
        flex: 1,
        textShadowColor: 'rgba(0, 0, 0, 0.5)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 2,
    },
    body: {
        padding: 20,
        paddingTop: spacing.sm,
    },
    message: {
        fontSize: typography.body,
        color: themeColors.textPrimary,
        lineHeight: typography.lineBody,
        fontWeight: '500',
    },
    actions: {
        flexDirection: 'row',
        padding: 20,
        paddingTop: spacing.lg,
        gap: 12,
        backgroundColor: themeColors.surface,
    },
    button: {
        flex: 1,
        paddingVertical: spacing.lg,
        paddingHorizontal: spacing.xl,
        borderRadius: radii.md,
        alignItems: 'center',
        minHeight: 52,
    },
    confirmButton: {
        // backgroundColor viene impostato dinamicamente
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 4,
    },
    cancelButton: {
        backgroundColor: themeColors.cardElevated,
        borderWidth: 2,
        borderColor: themeColors.cardBorder,
    },
    confirmButtonText: {
        fontSize: typography.body,
        fontWeight: '700',
        color: '#ffffff',
    },
    cancelButtonText: {
        fontSize: typography.body,
        fontWeight: '700',
        color: '#ffffff',
    },
})
