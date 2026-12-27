// src/features/positions/screens/PositionsScreen.tsx

import React from 'react'
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    ActivityIndicator,
    TouchableOpacity,
    RefreshControl,
} from 'react-native'
import { usePositions } from '../hooks/usePositions'
import { colors } from '@/shared/theme/colors'
import { PositionMetadata } from '../types/positions.types'

const PositionCard = ({ position }: { position: PositionMetadata }) => {
    return (
        <TouchableOpacity style={styles.positionCard}>
            <View style={styles.positionHeader}>
                <Text style={styles.positionCode}>{position.code}</Text>
                {position.abbreviation && (
                    <Text style={styles.positionAbbreviation}>{position.abbreviation}</Text>
                )}
            </View>
            <Text style={styles.positionName}>{position.name}</Text>
            {position.description && (
                <Text style={styles.positionDescription}>{position.description}</Text>
            )}
        </TouchableOpacity>
    )
}

const PositionCategory = ({ title, positions }: { title: string; positions: PositionMetadata[] }) => {
    return (
        <View style={styles.categoryContainer}>
            <Text style={styles.categoryTitle}>{title}</Text>
            <View style={styles.positionsGrid}>
                {positions.map((position) => (
                    <PositionCard key={position.id} position={position} />
                ))}
            </View>
        </View>
    )
}

export default function PositionsScreen() {
    const { data: positions, isLoading, isError, refetch } = usePositions()

    const categorizePositions = (positions: PositionMetadata[]) => {
        const guards = positions.filter(p => 
            p.code.includes('G') || (p.name && p.name.toLowerCase().includes('guard'))
        )
        const forwards = positions.filter(p => 
            p.code.includes('F') || (p.name && p.name.toLowerCase().includes('forward'))
        )
        const centers = positions.filter(p => 
            p.code === 'C' || (p.name && p.name.toLowerCase().includes('center'))
        )
        const others = positions.filter(p => 
            !guards.includes(p) && !forwards.includes(p) && !centers.includes(p)
        )

        return { guards, forwards, centers, others }
    }

    if (isLoading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#ff8c00" />
                <Text style={styles.loadingText}>Caricamento posizioni...</Text>
            </View>
        )
    }

    if (isError) {
        return (
            <View style={styles.center}>
                <Text style={styles.errorText}>Errore caricamento posizioni</Text>
                <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
                    <Text style={styles.retryText}>Riprova</Text>
                </TouchableOpacity>
            </View>
        )
    }

    const categorized = positions ? categorizePositions(positions) : { guards: [], forwards: [], centers: [], others: [] }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Posizioni Basket</Text>
            </View>

            <ScrollView
                style={styles.scrollView}
                refreshControl={
                    <RefreshControl refreshing={isLoading} onRefresh={refetch} />
                }
            >
                {categorized.guards.length > 0 && (
                    <PositionCategory title="Guardie" positions={categorized.guards} />
                )}
                
                {categorized.forwards.length > 0 && (
                    <PositionCategory title="Ali" positions={categorized.forwards} />
                )}
                
                {categorized.centers.length > 0 && (
                    <PositionCategory title="Centri" positions={categorized.centers} />
                )}
                
                {categorized.others.length > 0 && (
                    <PositionCategory title="Altre Posizioni" positions={categorized.others} />
                )}

                {!positions || positions.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>Nessuna posizione disponibile</Text>
                    </View>
                ) : null}
            </ScrollView>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    header: {
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: colors.cardBorder,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    scrollView: {
        flex: 1,
    },
    categoryContainer: {
        margin: 16,
    },
    categoryTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: 12,
    },
    positionsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    positionCard: {
        backgroundColor: colors.surface,
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        width: '48%',
        minHeight: 100,
    },
    positionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    positionCode: {
        fontSize: 20,
        fontWeight: 'bold',
        color: colors.primary,
    },
    positionAbbreviation: {
        fontSize: 14,
        color: colors.textMuted,
        backgroundColor: colors.cardBorder,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 8,
    },
    positionName: {
        fontSize: 14,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: 4,
    },
    positionDescription: {
        fontSize: 12,
        color: colors.textSecondary,
        lineHeight: 16,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        color: colors.textPrimary,
        marginTop: 10,
    },
    errorText: {
        color: colors.error,
        fontSize: 16,
        marginBottom: 20,
    },
    retryButton: {
        backgroundColor: colors.primary,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
    },
    retryText: {
        color: colors.textPrimary,
        fontWeight: 'bold',
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 60,
    },
    emptyText: {
        color: colors.textMuted,
        fontSize: 16,
    },
})
