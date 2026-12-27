import React, { useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native'
import { globalStyles } from '@/shared/theme/globalStyles'
import { CameraMode, CourtType } from '../types/workouts.types'
import { DEFAULT_YOLO_MODEL_ID } from '@/vision/yoloModels'
import { colors } from '@/shared/theme/colors'

export default function WorkoutSetupScreen({ navigation }: any) {
    const [cameraMode, setCameraMode] = useState<CameraMode>('ANGLE_45')
    const [courtType, setCourtType] = useState<CourtType>('HALF_COURT')
    const handleStartWorkout = () => {
        // Naviga alla schermata di calibrazione con parametri di configurazione
        // La sessione verrà creata dopo la calibrazione in CalibrationScreen
        const calibrationParams = {
            cameraMode,
            courtType,
            selectedResolution: null, // Use max resolution from device (sorted descending in CalibrationScreen)
            selectedFps: 30, // Force 30 FPS for workout (better tracking)
            selectedPoseResolution: 192, // Default pose resolution
            yoloDelegate: null, // Will use default
            poseDelegate: null, // Will use default
            yoloModelId: DEFAULT_YOLO_MODEL_ID, // Use default YOLO model (best_448_float16)
            moveNetModelId: null, // Will use default
        }
        console.log('[WorkoutSetup] Navigating to Calibration with params:', calibrationParams)
        console.log('[WorkoutSetup] yoloModelId being passed:', calibrationParams.yoloModelId)
        navigation.navigate('Calibration', calibrationParams)
    }

    const renderCameraModeOption = (mode: CameraMode, label: string, description: string) => (
        <TouchableOpacity
            style={[
                styles.optionCard,
                cameraMode === mode && styles.optionCardActive
            ]}
            onPress={() => setCameraMode(mode)}
            accessibilityRole="radio"
            accessibilityLabel={`Modalità camera: ${label}. ${description}`}
            accessibilityState={{ selected: cameraMode === mode }}
            accessibilityHint="Seleziona questa angolazione per il tracking dell'allenamento"
        >
            <View style={styles.optionHeader}>
                <View style={[
                    styles.radioButton,
                    cameraMode === mode && styles.radioButtonActive
                ]}>
                    {cameraMode === mode && <View style={styles.radioButtonInner} />}
                </View>
                <Text style={[
                    styles.optionTitle,
                    cameraMode === mode && styles.optionTitleActive
                ]}>
                    {label}
                </Text>
            </View>
            <Text style={styles.optionDescription}>{description}</Text>
        </TouchableOpacity>
    )

    const renderCourtTypeOption = (type: CourtType, label: string, description: string) => (
        <TouchableOpacity
            style={[
                styles.optionCard,
                courtType === type && styles.optionCardActive
            ]}
            onPress={() => setCourtType(type)}
            accessibilityRole="radio"
            accessibilityLabel={`Tipo di campo: ${label}. ${description}`}
            accessibilityState={{ selected: courtType === type }}
            accessibilityHint="Seleziona questa dimensione del campo per la sessione"
        >
            <View style={styles.optionHeader}>
                <View style={[
                    styles.radioButton,
                    courtType === type && styles.radioButtonActive
                ]}>
                    {courtType === type && <View style={styles.radioButtonInner} />}
                </View>
                <Text style={[
                    styles.optionTitle,
                    courtType === type && styles.optionTitleActive
                ]}>
                    {label}
                </Text>
            </View>
            <Text style={styles.optionDescription}>{description}</Text>
        </TouchableOpacity>
    )

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Nuovo Allenamento</Text>
            <Text style={styles.subtitle}>Configura la tua sessione di tiro</Text>

            <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
                {/* Modalità Camera */}
                <View style={styles.section}>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>Modalità Camera</Text>
                    <Text style={styles.sectionDescription}>
                        Posiziona il telefono e seleziona l'angolazione
                    </Text>

                    {renderCameraModeOption(
                        'ANGLE_45',
                        'Angolo 45°',
                        'Visuale diagonale ottimale per tracking completo'
                    )}
                    {renderCameraModeOption(
                        'LATERAL',
                        'Laterale',
                        'Visuale laterale dal lato del campo'
                    )}
                    {renderCameraModeOption(
                        'FRONTAL',
                        'Frontale',
                        'Visuale frontale dietro il canestro'
                    )}
                </View>

                {/* Tipo Campo */}
                <View style={styles.section}>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>Tipo Campo</Text>
                    <Text style={styles.sectionDescription}>
                        Seleziona la porzione di campo da utilizzare
                    </Text>

                    {renderCourtTypeOption(
                        'HALF_COURT',
                        'Mezzo Campo',
                        'Solo metà campo (distanze fino a 6.75m)'
                    )}
                    {renderCourtTypeOption(
                        'FULL_COURT',
                        'Campo Intero',
                        'Campo completo (distanze fino a 9.45m)'
                    )}
                </View>

                {/* Info Box */}
                <View style={styles.infoBox}>
                    <Text style={styles.infoIcon}>💡</Text>
                    <Text style={styles.infoText}>
                        Dopo aver configurato la sessione, dovrai calibrare il campo allineando l'overlay con il canestro reale.
                    </Text>
                </View>
            </ScrollView>

            {/* Pulsante Avvia */}
            <TouchableOpacity
                style={[globalStyles.button, styles.startButton]}
                onPress={handleStartWorkout}
                accessibilityRole="button"
                accessibilityLabel="Avvia allenamento"
                accessibilityHint="Procedi alla calibrazione del campo con le impostazioni selezionate"
            >
                <Text style={globalStyles.buttonText}>Avvia Allenamento</Text>
            </TouchableOpacity>

        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
        padding: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: 5,
    },
    subtitle: {
        fontSize: 14,
        color: colors.textMuted,
        marginBottom: 20,
    },
    scrollContainer: {
        flex: 1,
        marginBottom: 20,
    },
    section: {
        marginBottom: 25,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: 5,
    },
    sectionDescription: {
        fontSize: 13,
        color: colors.textMuted,
        marginBottom: 12,
    },
    optionCard: {
        backgroundColor: colors.surface,
        borderRadius: 12,
        padding: 15,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: colors.cardBorder,
    },
    optionCardActive: {
        borderColor: colors.primary,
        backgroundColor: colors.surface,
    },
    optionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    radioButton: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: colors.cardBorder,
        marginRight: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    radioButtonActive: {
        borderColor: colors.primary,
    },
    radioButtonInner: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: colors.primary,
    },
    optionTitle: {
        fontSize: 15,
        fontWeight: '600',
        color: colors.textPrimary,
        flex: 1,
    },
    optionTitleActive: {
        color: colors.primary,
    },
    optionDescription: {
        fontSize: 13,
        color: colors.textMuted,
        marginLeft: 32,
        lineHeight: 18,
    },
    infoBox: {
        backgroundColor: colors.background,
        borderRadius: 12,
        padding: 15,
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 10,
    },
    infoIcon: {
        fontSize: 20,
        marginRight: 10,
    },
    infoText: {
        fontSize: 13,
        color: colors.textSecondary,
        flex: 1,
        lineHeight: 18,
    },
    startButton: {
        backgroundColor: colors.primary,
    },
})
