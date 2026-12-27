import React, { useState, useEffect, useContext } from 'react'
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    Modal,
    TextInput,
    ScrollView,
    RefreshControl,
} from 'react-native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import {
    getTrainerPlayersProgress,
    getPlayerDetailsForTrainer,
    addTrainerFeedback,
    getTrainerFollows,
    unfollowPlayer,
    TrainerFollow,
} from '@/features/trainerFollow/api/trainerFollow.api'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { Users, Activity, Award, MessageSquare, X, Send, ChevronRight } from 'lucide-react-native'

export default function TrainerClientsScreen() {
    const auth = useContext(AuthContext)
    const user = auth?.user
    const { showError, showSuccess  } = useGlobalAlert()

    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [clients, setClients] = useState<any[]>([])
    const [follows, setFollows] = useState<TrainerFollow[]>([])
    const [activeList, setActiveList] = useState<'managed' | 'following'>('managed')
    const [busyFollowId, setBusyFollowId] = useState<string | null>(null)
    const [loadError, setLoadError] = useState(false)

    // Detail Modal State
    const [selectedPlayer, setSelectedPlayer] = useState<any>(null)
    const [modalVisible, setModalVisible] = useState(false)
    const [playerDetails, setPlayerDetails] = useState<any>(null)
    const [loadingDetails, setLoadingDetails] = useState(false)

    // Feedback Input State
    const [feedbackText, setFeedbackText] = useState('')
    const [submittingFeedback, setSubmittingFeedback] = useState(false)

    useEffect(() => {
        loadClients()
    }, [user?.id])

    const loadClients = async () => {
        if (!user?.id) return
        try {
            setLoading(true)
            setLoadError(false)
            const [managedPlayers, followedPlayers] = await Promise.all([
                getTrainerPlayersProgress(user.id),
                getTrainerFollows(user.id),
            ])
            setClients(managedPlayers || [])
            setFollows(followedPlayers || [])
        } catch (error: any) {
            console.error('Errore caricamento atleti seguiti:', error)
            setLoadError(true)
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }

    const handleRefresh = () => {
        setRefreshing(true)
        loadClients()
    }

    const handleUnfollow = async (follow: TrainerFollow) => {
        if (!user?.id || !follow.playerId || busyFollowId) return
        setBusyFollowId(follow.playerId)
        try {
            await unfollowPlayer(user.id, follow.playerId)
            setFollows(current => current.filter(item => item.playerId !== follow.playerId))
            showSuccess('Follow rimosso', 'Non segui più questo atleta.')
        } catch (error: any) {
            showError('Operazione non riuscita', error?.message || 'Impossibile rimuovere il follow.')
        } finally {
            setBusyFollowId(null)
        }
    }

    const renderFollowCard = ({ item }: { item: TrainerFollow }) => {
        const name = item.player?.displayName || (item.player ? item.player.username : null) || 'Profilo non più pubblico'
        return (
            <View style={styles.followCard}>
                <View style={styles.followAvatar}>
                    <Text style={styles.followAvatarText}>{name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.followInfo}>
                    <Text style={styles.followName}>{name}</Text>
                    <Text style={styles.followStatus}>
                        {item.player ? 'Segui sociale · nessun accesso ai dati privati' : 'Profilo non disponibile o non pubblico · puoi rimuovere il follow'}
                    </Text>
                </View>
                <TouchableOpacity
                    style={styles.unfollowButton}
                    onPress={() => void handleUnfollow(item)}
                    disabled={busyFollowId === item.playerId}
                    accessibilityRole="button"
                    accessibilityLabel={`Rimuovi follow di ${name}`}
                    accessibilityState={{ disabled: busyFollowId === item.playerId }}
                >
                    {busyFollowId === item.playerId
                        ? <ActivityIndicator size="small" color={colors.primary} />
                        : <Text style={styles.unfollowText}>Rimuovi</Text>}
                </TouchableOpacity>
            </View>
        )
    }

    const handleOpenDetail = async (player: any) => {
        setSelectedPlayer(player)
        setModalVisible(true)
        setFeedbackText('')
        setLoadingDetails(true)
        try {
            const playerId = player.playerId || player.id
            const details = await getPlayerDetailsForTrainer(playerId, user?.id || '')
            setPlayerDetails(details)
        } catch (error) {
            console.error('Errore caricamento dettagli atleta:', error)
            setPlayerDetails(player)
        } finally {
            setLoadingDetails(false)
        }
    }

    const handleSendFeedback = async () => {
        if (!feedbackText.trim() || !selectedPlayer || !user?.id) {
            showError('Attenzione', 'Inserisci un testo prima di inviare il feedback.')
            return
        }

        setSubmittingFeedback(true)
        try {
            const playerId = selectedPlayer.playerId || selectedPlayer.id
            await addTrainerFeedback({
                trainerId: user.id,
                playerId: playerId,
                feedback: feedbackText.trim(),
            })
            showSuccess('Successo', 'Feedback tecnico inviato con successo!')
            setFeedbackText('')
            // Ricarica dettagli
            const updatedDetails = await getPlayerDetailsForTrainer(playerId, user.id)
            setPlayerDetails(updatedDetails)
        } catch (error: any) {
            showError('Errore', error.message || 'Impossibile inviare il feedback.')
        } finally {
            setSubmittingFeedback(false)
        }
    }

    const renderClientCard = ({ item }: { item: any }) => {
        const playerName = item.displayName || item.playerName || item.username || 'Atleta'
        const totalSessions = item.totalSessions || item.sessionsCount || 0
        const score = item.workoutScore || item.score || 0
        const streak = item.streakDays || item.streak || 0
        const activeGoals = item.activeGoalsCount || 0

        return (
            <TouchableOpacity
                style={styles.card}
                activeOpacity={0.8}
                onPress={() => handleOpenDetail(item)}
            >
                <View style={styles.cardHeader}>
                    <View style={styles.avatarPlaceholder}>
                        <Text style={styles.avatarText}>{playerName.charAt(0).toUpperCase()}</Text>
                    </View>

                    <View style={styles.playerInfo}>
                        <Text style={styles.playerName}>{playerName}</Text>
                        <Text style={styles.playerRole}>{item.preferredPosition || item.roleCode || 'Giocatore'}</Text>
                    </View>

                    <ChevronRight color={colors.primary} size={20} />
                </View>

                <View style={styles.statsRow}>
                    <View style={styles.statBox}>
                        <Activity size={16} color={colors.primary} />
                        <Text style={styles.statValue}>{totalSessions}</Text>
                        <Text style={styles.statLabel}>Sessioni</Text>
                    </View>

                    <View style={styles.statBox}>
                        <Award size={16} color="#F59E0B" />
                        <Text style={styles.statValue}>{score}</Text>
                        <Text style={styles.statLabel}>Score</Text>
                    </View>

                    <View style={styles.statBox}>
                        <Text style={[styles.statValue, { color: '#10B981' }]}>🔥 {streak}</Text>
                        <Text style={styles.statLabel}>Streak</Text>
                    </View>

                    <View style={styles.statBox}>
                        <Users size={16} color="#6366F1" />
                        <Text style={styles.statValue}>{activeGoals}</Text>
                        <Text style={styles.statLabel}>Obiettivi</Text>
                    </View>
                </View>
            </TouchableOpacity>
        )
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Atleti in gestione</Text>
                <Text style={styles.subtitle}>Monitora gli atleti con assegnazione attiva e consenso valido.</Text>
            </View>

            <View style={styles.listTabs}>
                <TouchableOpacity
                    style={[styles.listTab, activeList === 'managed' && styles.listTabActive]}
                    onPress={() => setActiveList('managed')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: activeList === 'managed' }}
                >
                    <Text style={[styles.listTabText, activeList === 'managed' && styles.listTabTextActive]}>
                        In gestione ({clients.length})
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.listTab, activeList === 'following' && styles.listTabActive]}
                    onPress={() => setActiveList('following')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: activeList === 'following' }}
                >
                    <Text style={[styles.listTabText, activeList === 'following' && styles.listTabTextActive]}>
                        Seguiti ({follows.length})
                    </Text>
                </TouchableOpacity>
            </View>

            {loading ? (
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.loadingText}>Caricamento atleti...</Text>
                </View>
            ) : (
                <FlatList
                    data={activeList === 'managed' ? clients : follows}
                    keyExtractor={(item, index) => item.id || item.playerId || index.toString()}
                    renderItem={activeList === 'managed' ? renderClientCard : renderFollowCard}
                    contentContainerStyle={styles.listContent}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Users size={48} color="#4B5563" />
                            <Text style={styles.emptyTitle}>
                                {loadError ? 'Atleti non disponibili' : activeList === 'managed' ? 'Nessuna assegnazione attiva' : 'Non segui ancora atleti'}
                            </Text>
                            <Text style={styles.emptySubtitle}>
                                {loadError
                                    ? 'Non è stato possibile recuperare gli atleti. Controlla la connessione e riprova.'
                                    : activeList === 'managed'
                                        ? 'Puoi esplorare i profili pubblici in Scouting. Per consultare dati e progressi serve un’assegnazione attiva e il consenso dell’atleta: il semplice follow non autorizza l’accesso.'
                                        : 'Apri Scouting, consulta un profilo atleta pubblico e seleziona Segui atleta. Il follow non concede accesso ai dati privati.'}
                            </Text>
                            {loadError ? <TouchableOpacity onPress={() => void loadClients()} disabled={loading}><Text style={styles.emptyTitle}>{loading ? 'Caricamento…' : 'Riprova'}</Text></TouchableOpacity> : null}
                        </View>
                    }
                />
            )}

            {/* Modal Dettaglio Atleta & Form Feedback */}
            <Modal visible={modalVisible} animationType="slide" transparent={true} onRequestClose={() => setModalVisible(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Scheda Atleta</Text>
                            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeButton}>
                                <X color="#9CA3AF" size={24} />
                            </TouchableOpacity>
                        </View>

                        {loadingDetails ? (
                            <View style={styles.modalLoading}>
                                <ActivityIndicator size="large" color={colors.primary} />
                            </View>
                        ) : (
                            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                                <View style={styles.playerDetailHeader}>
                                    <View style={styles.largeAvatar}>
                                        <Text style={styles.largeAvatarText}>
                                            {(selectedPlayer?.displayName || selectedPlayer?.playerName || 'A').charAt(0).toUpperCase()}
                                        </Text>
                                    </View>
                                    <Text style={styles.detailName}>
                                        {selectedPlayer?.displayName || selectedPlayer?.playerName || selectedPlayer?.username}
                                    </Text>
                                    <Text style={styles.detailSub}>
                                        {selectedPlayer?.city ? `${selectedPlayer.city}, ` : ''}{selectedPlayer?.country || 'Italia'}
                                    </Text>
                                </View>

                                {/* Physical Info */}
                                <View style={styles.detailSection}>
                                    <Text style={styles.sectionTitle}>Parametri Fisici</Text>
                                    <View style={styles.gridRow}>
                                        <View style={styles.gridItem}>
                                            <Text style={styles.gridLabel}>Altezza</Text>
                                            <Text style={styles.gridValue}>{playerDetails?.heightCm || selectedPlayer?.heightCm || '--'} cm</Text>
                                        </View>
                                        <View style={styles.gridItem}>
                                            <Text style={styles.gridLabel}>Peso</Text>
                                            <Text style={styles.gridValue}>{playerDetails?.weightKg || selectedPlayer?.weightKg || '--'} kg</Text>
                                        </View>
                                        <View style={styles.gridItem}>
                                            <Text style={styles.gridLabel}>Elevazione</Text>
                                            <Text style={styles.gridValue}>{playerDetails?.verticalJumpCm || '--'} cm</Text>
                                        </View>
                                    </View>
                                </View>

                                {/* Technical Feedback Form */}
                                <View style={styles.detailSection}>
                                    <Text style={styles.sectionTitle}>Invia Feedback Tecnico</Text>
                                    <TextInput
                                        style={styles.feedbackInput}
                                        placeholder="Scrivi una nota o un consiglio di allenamento..."
                                        placeholderTextColor="#6B7280"
                                        multiline
                                        numberOfLines={3}
                                        value={feedbackText}
                                        onChangeText={setFeedbackText}
                                    />
                                    <TouchableOpacity
                                        style={styles.sendButton}
                                        onPress={handleSendFeedback}
                                        disabled={submittingFeedback}
                                    >
                                        {submittingFeedback ? (
                                            <ActivityIndicator color="#FFF" size="small" />
                                        ) : (
                                            <>
                                                <Send size={16} color="#FFF" style={{ marginRight: 8 }} />
                                                <Text style={styles.sendButtonText}>Invia Feedback</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </View>

                                {/* History Feedbacks */}
                                {playerDetails?.feedbacks && playerDetails.feedbacks.length > 0 && (
                                    <View style={styles.detailSection}>
                                        <Text style={styles.sectionTitle}>Storico Note Tecniche</Text>
                                        {playerDetails.feedbacks.map((fb: any, i: number) => (
                                            <View key={fb.id || i} style={styles.feedbackCard}>
                                                <View style={styles.feedbackCardHeader}>
                                                    <MessageSquare size={14} color={colors.primary} />
                                                    <Text style={styles.feedbackDate}>{fb.createdAt ? new Date(fb.createdAt).toLocaleDateString('it-IT') : 'Recente'}</Text>
                                                </View>
                                                <Text style={styles.feedbackContent}>{fb.feedback}</Text>
                                            </View>
                                        ))}
                                    </View>
                                )}
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
        padding: 20,
    },
    header: {
        marginBottom: 20,
    },
    title: {
        fontSize: 26,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    subtitle: {
        fontSize: 14,
        color: colors.textSecondary,
        marginTop: 4,
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        color: colors.textSecondary,
        marginTop: 10,
    },
    listContent: {
        paddingBottom: 40,
    },
    listTabs: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 10, padding: 4, marginBottom: 14 },
    listTab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
    listTabActive: { backgroundColor: colors.primary },
    listTabText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
    listTabTextActive: { color: colors.background },
    followCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
    followAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    followAvatarText: { color: colors.primary, fontSize: 17, fontWeight: '700' },
    followInfo: { flex: 1, marginRight: 8 },
    followName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
    followStatus: { color: colors.textSecondary, fontSize: 11, marginTop: 3 },
    unfollowButton: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: colors.surface, minWidth: 68, alignItems: 'center' },
    unfollowText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
    card: {
        backgroundColor: colors.cardElevated,
        borderRadius: 16,
        padding: 16,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: colors.cardBorder,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 14,
    },
    avatarPlaceholder: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    avatarText: {
        color: colors.textPrimary,
        fontSize: 18,
        fontWeight: 'bold',
    },
    playerInfo: {
        flex: 1,
    },
    playerName: {
        color: colors.textPrimary,
        fontSize: 17,
        fontWeight: 'bold',
    },
    playerRole: {
        color: colors.textSecondary,
        fontSize: 13,
        marginTop: 2,
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        backgroundColor: colors.surface,
        borderRadius: 12,
        padding: 12,
    },
    statBox: {
        alignItems: 'center',
        flex: 1,
    },
    statValue: {
        color: colors.textPrimary,
        fontSize: 15,
        fontWeight: 'bold',
        marginTop: 4,
    },
    statLabel: {
        color: colors.textMuted,
        fontSize: 11,
        marginTop: 2,
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
        paddingHorizontal: 20,
    },
    emptyTitle: {
        color: colors.textPrimary,
        fontSize: 18,
        fontWeight: 'bold',
        marginTop: 16,
    },
    emptySubtitle: {
        color: colors.textSecondary,
        fontSize: 14,
        textAlign: 'center',
        marginTop: 8,
        lineHeight: 20,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.75)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: colors.cardElevated,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: '85%',
        padding: 20,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    closeButton: {
        padding: 4,
    },
    modalLoading: {
        paddingVertical: 40,
        alignItems: 'center',
    },
    modalBody: {
        marginBottom: 10,
    },
    playerDetailHeader: {
        alignItems: 'center',
        marginBottom: 20,
    },
    largeAvatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    largeAvatarText: {
        color: colors.textPrimary,
        fontSize: 26,
        fontWeight: 'bold',
    },
    detailName: {
        color: colors.textPrimary,
        fontSize: 20,
        fontWeight: 'bold',
    },
    detailSub: {
        color: colors.textSecondary,
        fontSize: 13,
        marginTop: 2,
    },
    detailSection: {
        marginBottom: 20,
    },
    sectionTitle: {
        color: colors.primary,
        fontSize: 14,
        fontWeight: 'bold',
        textTransform: 'uppercase',
        marginBottom: 10,
    },
    gridRow: {
        flexDirection: 'row',
        gap: 10,
    },
    gridItem: {
        flex: 1,
        backgroundColor: colors.surface,
        borderRadius: 10,
        padding: 10,
        alignItems: 'center',
    },
    gridLabel: {
        color: colors.textMuted,
        fontSize: 11,
    },
    gridValue: {
        color: colors.textPrimary,
        fontSize: 15,
        fontWeight: 'bold',
        marginTop: 4,
    },
    feedbackInput: {
        backgroundColor: colors.surface,
        color: colors.textPrimary,
        borderRadius: 12,
        padding: 12,
        fontSize: 14,
        textAlignVertical: 'top',
        marginBottom: 12,
    },
    sendButton: {
        backgroundColor: colors.primary,
        borderRadius: 12,
        paddingVertical: 12,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    sendButtonText: {
        color: colors.textPrimary,
        fontWeight: 'bold',
        fontSize: 15,
    },
    feedbackCard: {
        backgroundColor: colors.surface,
        borderRadius: 10,
        padding: 12,
        marginBottom: 8,
    },
    feedbackCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 6,
    },
    feedbackDate: {
        color: colors.textMuted,
        fontSize: 11,
        marginLeft: 6,
    },
    feedbackContent: {
        color: colors.textSecondary,
        fontSize: 13,
        lineHeight: 18,
    },
})
