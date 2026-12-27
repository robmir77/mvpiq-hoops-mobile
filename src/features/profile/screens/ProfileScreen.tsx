// features/profile/screens/ProfileScreen.tsx

import React, { useContext, useEffect, useState } from 'react'
import {
    View,
    Text,
    ActivityIndicator,
    StyleSheet,
    Image,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { useProfile } from '../hooks/useProfile'
import { getAllPositions } from '@/features/positions/api/positions.api'
import { PositionMetadata } from '@/features/positions/types/positions.types'
import { PositionCard } from '@/shared/components/PositionCard'
import { useQuery } from '@tanstack/react-query'
import { getMyTeams } from '@/features/teams/api/organizationTeams.api'
import { colors } from '@/shared/theme/colors'

export default function ProfileScreen() {
    const navigation = useNavigation<any>()
    const auth = useContext(AuthContext)

    const user = auth?.user
    const { data, isLoading, isError, refetch } = useProfile(user?.id)
    const teamsQuery = useQuery({
        queryKey: ['teams', 'mine', user?.id],
        queryFn: getMyTeams,
        enabled: !!user?.id,
        retry: 1,
    })

    const [positions, setPositions] = useState<PositionMetadata[]>([])
    const [loadingPositions, setLoadingPositions] = useState(true)
    const [refreshing, setRefreshing] = useState(false)

    const onRefresh = async () => {
        setRefreshing(true)
        try {
            await Promise.all([refetch(), teamsQuery.refetch()])
        } finally {
            setRefreshing(false)
        }
    }

    useEffect(() => {
        const loadPositions = async () => {
            try {
                const data = await getAllPositions()
                setPositions(data)
            } catch (error) {
                console.error('Errore caricamento posizioni:', error)
            } finally {
                setLoadingPositions(false)
            }
        }

        loadPositions()
    }, [])

    if (!auth) return null

    if (isLoading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#ff8c00" />
            </View>
        )
    }

    if (isError || !data) {
        return (
            <View style={styles.center} accessibilityRole="alert">
                <Text style={{ color: 'white' }}>Errore caricamento profilo</Text>
                <TouchableOpacity onPress={() => { void refetch() }} accessibilityRole="button" accessibilityLabel="Riprova a caricare il profilo" style={styles.editButton}>
                    <Text style={styles.editButtonText}>Riprova</Text>
                </TouchableOpacity>
            </View>
        )
    }

    return (
        <ScrollView
            style={styles.container}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
        >
            {/* Header */}
            <View style={styles.header}>
                {data.avatarUrl ? (
                    <Image source={{ uri: data.avatarUrl }} style={styles.avatar} accessibilityLabel={`Foto profilo di ${data.displayName || data.username || 'atleta'}`} />
                ) : (
                    <View style={[styles.avatar, { backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }]}>
                        <Text style={{ color: colors.primary, fontSize: 44, fontWeight: '800' }}>{(data.displayName || data.username || 'A').trim().charAt(0).toUpperCase()}</Text>
                    </View>
                )}

                <Text accessibilityRole="header" style={styles.name}>{data?.displayName || data?.username || 'Profilo'}</Text>

                <Text style={styles.position}>
                    {data.mainPositionLabel
                        ? `${data.mainPositionLabel}${data.level ? ` • ${data.level}` : ''}`
                        : data.level ?? ''}
                </Text>

                {/* Pulsanti Azione */}
                <View style={styles.actionButtons}>
                    <TouchableOpacity
                        style={styles.editButton}
                        onPress={() => navigation.navigate('EditProfile', { playerId: data.id })}
                        accessibilityRole="button"
                        accessibilityLabel="Modifica profilo atleta"
                    >
                        <Text style={styles.editButtonText}>Modifica Profilo</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.editButton, styles.cvButton]}
                        onPress={() => navigation.navigate('EditCv', { playerId: data.id })}
                        accessibilityRole="button"
                        accessibilityLabel="Modifica CV sportivo"
                    >
                        <Text style={styles.editButtonText}>Modifica CV sportivo</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Informazioni Base */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">Informazioni Personali</Text>
                
                <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>👤 Nome</Text>
                    <Text style={styles.infoValue}>{data.displayName || '-'}</Text>
                </View>

                <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>📍 Città</Text>
                    <Text style={styles.infoValue}>{data.city || '-'}</Text>
                </View>

                <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>🌍 Paese</Text>
                    <Text style={styles.infoValue}>{data.country || '-'}</Text>
                </View>

                <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>🎂 Data di nascita</Text>
                    <Text style={styles.infoValue}>{data.birthDate || '-'}</Text>
                </View>
            </View>

            {/* Squadre e numeri di maglia */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">Squadre e numeri di maglia</Text>
                {teamsQuery.isLoading ? (
                    <ActivityIndicator color={colors.primary} />
                ) : teamsQuery.isError ? (
                    <View>
                        <Text style={styles.teamEmpty}>Impossibile caricare le squadre.</Text>
                        <TouchableOpacity onPress={() => { void teamsQuery.refetch() }} accessibilityRole="button" accessibilityLabel="Riprova a caricare le squadre">
                            <Text style={styles.teamEmpty}>Riprova</Text>
                        </TouchableOpacity>
                    </View>
                ) : (teamsQuery.data ?? []).length === 0 ? (
                    <Text style={styles.teamEmpty}>Non hai ancora una squadra associata al tuo profilo.</Text>
                ) : (
                    (teamsQuery.data ?? []).map(team => (
                        <View key={team.id} style={[styles.teamProfileCard, { borderLeftColor: team.primaryColor || colors.primary }]}>
                            <View style={[styles.teamColorMark, { backgroundColor: team.primaryColor || colors.primary, borderColor: team.secondaryColor || colors.background }]} />
                            <View style={styles.teamProfileInfo}>
                                <Text style={styles.teamProfileName}>{team.name}</Text>
                                <Text style={styles.teamProfileMeta}>{team.sportName || team.sportCode}</Text>
                            </View>
                            {team.jerseyNumber !== null && team.jerseyNumber !== undefined ? (
                                <View style={[styles.jerseyBadge, { backgroundColor: team.primaryColor || colors.primary }]}>
                                    <Text style={styles.jerseyBadgeText}>#{team.jerseyNumber}</Text>
                                </View>
                            ) : <Text style={styles.noJersey}>N. maglia —</Text>}
                        </View>
                    ))
                )}
            </View>

            {/* Statistiche Fisiche */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">Statistiche Fisiche</Text>
                
                <View style={styles.statsGrid}>
                    <View style={styles.statItem}>
                        <Text style={styles.statValue}>{data.heightCm || '-'} cm</Text>
                        <Text style={styles.statLabel}>Altezza</Text>
                    </View>

                    <View style={styles.statItem}>
                        <Text style={styles.statValue}>{data.weightKg || '-'} kg</Text>
                        <Text style={styles.statLabel}>Peso</Text>
                    </View>
                </View>
            </View>

            {/* Posizioni di Gioco */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">Posizioni di Gioco</Text>
                
                {/* Posizione Principale */}
                <Text style={styles.subsectionTitle}>Posizione Principale</Text>
                {loadingPositions ? (
                    <Text style={styles.loadingText}>Caricamento posizioni...</Text>
                ) : (
                    <View style={styles.positionsGrid}>
                        {(() => {
                            // Extract main position from backend structure
                            let mainPositionId = data.mainPositionId;
                            if (!mainPositionId && data.positions && Array.isArray(data.positions)) {
                                const mainPos = data.positions.find((p: any) => p.isPrimary === true);
                                mainPositionId = mainPos?.position?.id;
                            }
                            
                            return positions
                                .filter(pos => mainPositionId === pos.id)
                                .map(pos => (
                                    <PositionCard
                                        key={pos.id}
                                        label={`${pos.code} - ${pos.name}`}
                                        selected={true}
                                        disabled={true}
                                        onPress={() => {}}
                                    />
                                ));
                        })()}
                    </View>
                )}

                {/* Posizioni Secondarie */}
                <Text style={styles.subsectionTitle}>Posizioni Secondarie</Text>
                {loadingPositions ? (
                    <Text style={styles.loadingText}>Caricamento posizioni...</Text>
                ) : (
                    <View style={styles.positionsGrid}>
                        {(() => {
                            // Extract secondary positions from backend structure
                            let secondaryPositionIds = data.secondaryPositionIds;
                            if ((!secondaryPositionIds || secondaryPositionIds.length === 0) && data.positions && Array.isArray(data.positions)) {
                                secondaryPositionIds = data.positions
                                    .filter((p: any) => p.isPrimary === false)
                                    .map((p: any) => p.position?.id)
                                    .filter(Boolean);
                            }
                            
                            return positions
                                .filter(pos => secondaryPositionIds?.includes(pos.id))
                                .map(pos => (
                                    <PositionCard
                                        key={pos.id}
                                        label={`${pos.code} - ${pos.name}`}
                                        selected={true}
                                        disabled={true}
                                        onPress={() => {}}
                                    />
                                ));
                        })()}
                    </View>
                )}
            </View>
        </ScrollView>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.background,
    },
    header: {
        alignItems: 'center',
        paddingVertical: 30,
    },
    avatar: {
        width: 140,
        height: 140,
        borderRadius: 70,
        borderWidth: 3,
        borderColor: colors.primary,
    },
    name: {
        marginTop: 15,
        fontSize: 24,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    position: {
        marginTop: 5,
        fontSize: 16,
        color: colors.textSecondary,
    },
    actionButtons: {
        marginTop: 20,
        gap: 10,
    },
    editButton: {
        backgroundColor: colors.primary,
        paddingVertical: 10,
        paddingHorizontal: 20,
        borderRadius: 20,
        alignItems: 'center',
    },
    cvButton: {
        backgroundColor: colors.primary,
    },
    editButtonText: {
        color: colors.background,
        fontWeight: 'bold',
    },
    section: {
        marginTop: 30,
        paddingHorizontal: 20,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: 15,
    },
    subsectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.primary,
        marginTop: 20,
        marginBottom: 10,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: colors.cardBorder,
    },
    infoLabel: {
        fontSize: 16,
        color: colors.textSecondary,
        flex: 1,
    },
    infoValue: {
        fontSize: 16,
        color: colors.textPrimary,
        fontWeight: '500',
    },
    teamEmpty: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, backgroundColor: colors.card, borderRadius: 12, padding: 14 },
    teamProfileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 12, borderLeftWidth: 4, padding: 12, marginBottom: 9, gap: 10 },
    teamColorMark: { width: 18, height: 18, borderRadius: 6, borderWidth: 3 },
    teamProfileInfo: { flex: 1 },
    teamProfileName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
    teamProfileMeta: { color: colors.textSecondary, fontSize: 11, marginTop: 3 },
    jerseyBadge: { minWidth: 42, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, alignItems: 'center' },
    jerseyBadgeText: { color: colors.background, fontWeight: '800', fontSize: 15 },
    noJersey: { color: colors.textSecondary, fontSize: 11 },
    statsGrid: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        backgroundColor: colors.card,
        borderRadius: 15,
        paddingVertical: 20,
    },
    statItem: {
        alignItems: 'center',
    },
    statValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: colors.primary,
    },
    statLabel: {
        fontSize: 12,
        color: colors.textSecondary,
        marginTop: 5,
    },
    positionsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginTop: 10,
    },
    loadingText: {
        color: colors.textSecondary,
        fontSize: 14,
        fontStyle: 'italic',
    },
})