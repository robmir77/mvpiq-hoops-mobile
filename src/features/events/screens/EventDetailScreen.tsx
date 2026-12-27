import React, { useContext, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, TextInput,
} from 'react-native'
import { colors } from '@/shared/theme/colors'
import { globalStyles } from '@/shared/theme/globalStyles'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { UserRole } from '@/features/auth/types/auth.types'
import { useEvent, useJoinEvent, useLeaveEvent, useDeleteEvent, useUpdateRsvp } from '../hooks/useEvents'
import { RsvpStatus, EventParticipant } from '../types/events.types'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { inviteUserToEvent } from '../api/events.api'
import { getFriends } from '@/features/friends/api/friends.api'

const RSVP_LABELS: Record<RsvpStatus, string> = {
    GOING: '✅ Ci vado',
    MAYBE: '🤔 Forse',
    NOT_GOING: '❌ Non vengo',
    INVITED: '📩 Invitato',
    WAITLISTED: '⏳ Lista d’attesa',
}

function ParticipantRow({ p }: { p: EventParticipant }) {
    return (
        <View style={styles.participantRow}>
            <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                    {(p.userDisplayName ?? '?').charAt(0).toUpperCase()}
                </Text>
            </View>
            <Text style={styles.participantName} numberOfLines={1}>
                {p.userDisplayName ?? 'Utente'}
            </Text>
            <Text style={styles.rsvpLabel}>{RSVP_LABELS[p.rsvpStatus]}</Text>
        </View>
    )
}

export default function EventDetailScreen({ route, navigation }: any) {
    const { id: eventId } = route.params
    const auth = useContext(AuthContext)
    const userId = auth?.user?.id ?? ''
    const isGuest = auth?.activeRole === UserRole.GUEST

    const { data: event, isLoading, isError, refetch } = useEvent(eventId, userId)
    const joinMutation = useJoinEvent(userId)
    const leaveMutation = useLeaveEvent(userId)
    const deleteMutation = useDeleteEvent(userId)
    const updateRsvpMutation = useUpdateRsvp(userId, eventId)
    const { showWarning, showError, showSuccess  } = useGlobalAlert()
    const queryClient = useQueryClient()

    const [rsvpLoading, setRsvpLoading] = useState(false)
    const [inviteQuery, setInviteQuery] = useState('')
    const [inviteResults, setInviteResults] = useState<any[]>([])
    const [inviteLoading, setInviteLoading] = useState(false)
    const [inviteSendingId, setInviteSendingId] = useState<string | null>(null)

    if (isLoading) {
        return (
            <View style={[globalStyles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator color={colors.primary} size="large" />
            </View>
        )
    }

    if (isError || !event) {
        return (
            <View style={[globalStyles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]} accessibilityRole="alert">
                <Text style={{ color: colors.textPrimary, fontSize: 16, textAlign: 'center', marginBottom: 14 }}>Non è stato possibile caricare l’evento.</Text>
                <TouchableOpacity onPress={() => { void refetch() }} accessibilityRole="button" accessibilityLabel="Riprova a caricare il dettaglio evento">
                    <Text style={{ color: colors.primary, fontWeight: '700' }}>Riprova</Text>
                </TouchableOpacity>
            </View>
        )
    }

    const isCreator = event.creatorId === userId
    const myParticipation = event.participants?.find(p => p.userId === userId)
    const isParticipant = !!myParticipation
    const canJoin = !isGuest && !isParticipant && (event.status === 'OPEN' || (event.status === 'FULL' && event.allowWaitlist !== false))

    const startDate = new Date(event.startsAt)
    const dateLabel = startDate.toLocaleDateString('it-IT', {
        weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    })
    const timeLabel = startDate.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })

    const handleJoin = async () => {
        try {
            const result = await joinMutation.mutateAsync(eventId)
            showSuccess(result.rsvpStatus === 'WAITLISTED' ? 'In lista d’attesa' : 'Iscritto!', result.rsvpStatus === 'WAITLISTED' ? 'Ti avviseremo quando si libererà un posto.' : 'Sei stato aggiunto all\'evento.')
        } catch (e: any) {
            showError('Errore', e.message)
        }
    }

    const handleLeave = () => {
        showWarning(
            'Abbandona evento',
            'Sei sicuro di voler abbandonare questo evento?',
            async () => {
                try {
                    await leaveMutation.mutateAsync(eventId)
                } catch (e: any) {
                    showError('Errore', e.message)
                }
            }
        )
    }

    const handleDelete = () => {
        showWarning(
            'Elimina evento',
            'Sei sicuro di voler eliminare questo evento? L\'azione non è reversibile.',
            async () => {
                try {
                    await deleteMutation.mutateAsync(eventId)
                    navigation.goBack()
                } catch (e: any) {
                    showError('Errore', e.message)
                }
            }
        )
    }

    const handleSearchInvitees = async () => {
        if (inviteQuery.trim().length < 2) {
            showWarning('Ricerca', 'Inserisci almeno 2 caratteri per cercare tra i tuoi amici.');
            return;
        }
        setInviteLoading(true);
        try {
            const friends = await getFriends(userId)
            const query = inviteQuery.trim().toLowerCase()
            setInviteResults(friends.filter((u: any) =>
                u.id !== userId
                && !event.participants?.some(p => p.userId === u.id)
                && ((u.displayName || '').toLowerCase().includes(query) || u.username.toLowerCase().includes(query))
            ));
        } catch (e: any) {
            showError('Errore', e?.response?.data?.message || 'Impossibile caricare la lista amici.');
        } finally {
            setInviteLoading(false);
        }
    };

    const handleInvite = async (targetUserId: string) => {
        setInviteSendingId(targetUserId);
        try {
            await inviteUserToEvent(userId, eventId, targetUserId);
            await queryClient.invalidateQueries({ queryKey: ['events', eventId] });
            setInviteResults(items => items.filter(u => u.id !== targetUserId));
            showSuccess('Invito inviato', 'L’utente riceverà un messaggio e una notifica push.');
        } catch (e: any) {
            showError('Errore', e.message || 'Impossibile inviare l’invito.');
        } finally {
            setInviteSendingId(null);
        }
    };

    const handleRsvp = async (status: RsvpStatus) => {
        setRsvpLoading(true)
        try {
            const result = await updateRsvpMutation.mutateAsync(status)
            if (result.rsvpStatus === 'WAITLISTED') showSuccess('In lista d’attesa', 'Ti avviseremo quando si libererà un posto.')
            else if (status === 'GOING') showSuccess('Presenza confermata', 'Sei tra i partecipanti confermati.')
        } catch (e: any) {
            showError('Errore', e.message)
        } finally {
            setRsvpLoading(false)
        }
    }

    const goingParticipants = event.participants?.filter(p => p.rsvpStatus === 'GOING') ?? []
    const otherParticipants = event.participants?.filter(p => p.rsvpStatus !== 'GOING' && p.rsvpStatus !== 'WAITLISTED') ?? []

    return (
        <View style={globalStyles.container}>
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>

                {/* Tipo + stato */}
                <View style={styles.topRow}>
                    <View style={styles.typeBadge}>
                        <Text style={styles.typeBadgeText}>{event.type}</Text>
                    </View>
                    <Text style={[
                        styles.statusText,
                        event.status === 'OPEN' && { color: '#22c55e' },
                        event.status === 'FULL' && { color: '#f59e0b' },
                        event.status === 'CANCELLED' && { color: '#ef4444' },
                    ]}>
                        {event.status}
                    </Text>
                </View>

                {/* Titolo */}
                <Text style={styles.title} accessibilityRole="header">{event.title}</Text>

                {/* Data/ora */}
                <View style={styles.infoBox}>
                    <Text style={styles.infoLabel}>📅 Data</Text>
                    <Text style={styles.infoValue}>{dateLabel} · {timeLabel}</Text>
                </View>

                {/* Location */}
                {event.location && (
                    <View style={styles.infoBox}>
                        <Text style={styles.infoLabel}>📍 Luogo</Text>
                        <Text style={styles.infoValue}>
                            {event.location.name}
                            {event.location.address ? `\n${event.location.address}` : ''}
                            {event.location.city ? `, ${event.location.city}` : ''}
                        </Text>
                    </View>
                )}

                {event.entryFeeAmount != null && event.entryFeeAmount > 0 && (
                    <View style={styles.infoBox}>
                        <Text style={styles.infoLabel}>💶 Quota di partecipazione</Text>
                        <Text style={styles.infoValue}>{event.entryFeeAmount.toFixed(2)} {event.entryFeeCurrency || 'EUR'} · da concordare tra i partecipanti</Text>
                    </View>
                )}
                {event.prizeDescription ? (
                    <View style={styles.infoBox}>
                        <Text style={styles.infoLabel}>🏆 Premi in palio</Text>
                        <Text style={styles.infoValue}>{event.prizeDescription}</Text>
                    </View>
                ) : null}

                {/* Partecipanti */}
                <View style={styles.infoBox}>
                    <Text style={styles.infoLabel}>👥 Partecipanti</Text>
                    <Text style={styles.infoValue}>
                        {event.participantCount}
                        {event.maxParticipants ? ` / ${event.maxParticipants}` : ''} confermati
                    </Text>
                </View>

                {/* Descrizione */}
                {event.description ? (
                    <View style={styles.descBox}>
                        <Text style={styles.infoLabel}>📝 Note</Text>
                        <Text style={styles.descText}>{event.description}</Text>
                    </View>
                ) : null}

                {/* CTA principale */}
                {!isCreator && !isGuest && (
                    <View style={styles.ctaRow}>
                        {canJoin && (
                            <TouchableOpacity
                                style={styles.joinButton}
                                onPress={handleJoin}
                                disabled={joinMutation.isPending}
                                activeOpacity={0.8}
                                accessibilityRole="button"
                                accessibilityLabel={event.status === 'FULL' ? 'Entra nella lista d’attesa' : 'Partecipa all’evento'}
                            >
                                <Text style={styles.joinButtonText}>
                                    {joinMutation.isPending ? 'Iscrizione...' : event.status === 'FULL' ? '⏳ Accodati' : '✅ Partecipo'}
                                </Text>
                            </TouchableOpacity>
                        )}
                        {isParticipant && (
                            <TouchableOpacity
                                style={styles.leaveButton}
                                onPress={handleLeave}
                                disabled={leaveMutation.isPending}
                                activeOpacity={0.8}
                                accessibilityRole="button"
                                accessibilityLabel="Abbandona evento"
                            >
                                <Text style={styles.leaveButtonText}>
                                    {leaveMutation.isPending ? '...' : 'Abbandona'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}

                {/* RSVP update (se già iscritto) */}
                {!isGuest && isParticipant && myParticipation && (
                    <View style={styles.rsvpRow}>
                        <Text style={styles.sectionTitle}>Aggiorna RSVP</Text>
                        <View style={styles.rsvpButtons}>
                            {(['GOING', 'MAYBE', 'NOT_GOING'] as RsvpStatus[]).map(s => (
                                <TouchableOpacity
                                    key={s}
                                    style={[
                                        styles.rsvpButton,
                                        myParticipation.rsvpStatus === s && styles.rsvpButtonActive,
                                    ]}
                                    onPress={() => handleRsvp(s)}
                                    disabled={rsvpLoading}
                                    accessibilityRole="radio"
                                    accessibilityLabel={RSVP_LABELS[s]}
                                    accessibilityState={{ selected: myParticipation.rsvpStatus === s }}
                                >
                                    <Text style={[
                                        styles.rsvpButtonText,
                                        myParticipation.rsvpStatus === s && styles.rsvpButtonTextActive,
                                    ]}>
                                        {RSVP_LABELS[s]}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                )}

                {/* Azioni creatore */}
                {isCreator && (
                    <View style={styles.creatorActions}>
                        <TouchableOpacity
                            style={styles.editButton}
                            onPress={() => navigation.navigate('EventCreate', { eventId: event.id })}
                            activeOpacity={0.8}
                            accessibilityRole="button"
                            accessibilityLabel="Modifica evento"
                        >
                            <Text style={styles.editButtonText}>✏️ Modifica</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={handleDelete}
                            disabled={deleteMutation.isPending}
                            activeOpacity={0.8}
                            accessibilityRole="button"
                            accessibilityLabel="Elimina evento"
                        >
                            <Text style={styles.deleteButtonText}>
                                {deleteMutation.isPending ? '...' : '🗑 Elimina'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Lista partecipanti confermati */}
                {goingParticipants.length > 0 && (
                    <View style={styles.participantsSection}>
                        <Text style={styles.sectionTitle}>Confermati ({goingParticipants.length})</Text>
                        {goingParticipants.map(p => <ParticipantRow key={p.id} p={p} />)}
                    </View>
                )}

                {/* Lista d'attesa */}
                {event.participants?.some(p => p.rsvpStatus === 'WAITLISTED') && (
                    <View style={styles.participantsSection}>
                        <Text style={styles.sectionTitle}>Lista d’attesa ({event.waitlistCount ?? event.participants?.filter(p => p.rsvpStatus === 'WAITLISTED').length})</Text>
                        {event.participants?.filter(p => p.rsvpStatus === 'WAITLISTED').map(p => <ParticipantRow key={p.id} p={p} />)}
                    </View>
                )}

                {/* Lista altri (maybe / invited) */}
                {otherParticipants.length > 0 && (
                    <View style={styles.participantsSection}>
                        <Text style={styles.sectionTitle}>In attesa ({otherParticipants.length})</Text>
                        {otherParticipants.map(p => <ParticipantRow key={p.id} p={p} />)}
                    </View>
                )}

                {isCreator && (
                    <View style={styles.participantsSection}>
                        <Text style={styles.sectionTitle}>Invita amici</Text>
                        <TextInput
                            style={styles.inviteInput}
                            placeholder="Cerca tra i tuoi amici..."
                            placeholderTextColor={colors.textSecondary}
                            value={inviteQuery}
                            onChangeText={setInviteQuery}
                            autoCapitalize="none"
                        />
                        <TouchableOpacity style={styles.inviteSearchButton} onPress={handleSearchInvitees} disabled={inviteLoading} accessibilityRole="button" accessibilityLabel="Cerca amici da invitare">
                            <Text style={styles.inviteSearchText}>{inviteLoading ? 'Ricerca...' : 'Cerca amici'}</Text>
                        </TouchableOpacity>
                        {inviteResults.map(user => (
                            <View key={user.id} style={styles.inviteResultRow}>
                                <Text style={styles.participantName}>{user.displayName || user.username}</Text>
                                <TouchableOpacity style={styles.inviteButton} onPress={() => handleInvite(user.id)} disabled={inviteSendingId === user.id} accessibilityRole="button" accessibilityLabel={`Invita ${user.displayName || user.username}`}>
                                    <Text style={styles.inviteButtonText}>{inviteSendingId === user.id ? 'Invio...' : 'Invita'}</Text>
                                </TouchableOpacity>
                            </View>
                        ))}
                    </View>
                )}

            </ScrollView>
        </View>
    )
}

const styles = StyleSheet.create({
    topRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    typeBadge: {
        backgroundColor: colors.cardElevated,
        borderRadius: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    typeBadgeText: {
        color: colors.primary,
        fontSize: 12,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    statusText: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.textSecondary,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    title: {
        fontSize: 22,
        fontWeight: '800',
        color: colors.textPrimary,
        marginBottom: 16,
        lineHeight: 28,
    },
    infoBox: {
        backgroundColor: colors.card,
        borderRadius: 10,
        padding: 12,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: colors.cardBorder,
    },
    infoLabel: {
        color: colors.textSecondary,
        fontSize: 12,
        marginBottom: 3,
        fontWeight: '600',
    },
    infoValue: {
        color: colors.textPrimary,
        fontSize: 14,
        fontWeight: '500',
    },
    descBox: {
        backgroundColor: colors.card,
        borderRadius: 10,
        padding: 12,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.cardBorder,
    },
    descText: {
        color: colors.textPrimary,
        fontSize: 14,
        lineHeight: 20,
    },
    ctaRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 16,
    },
    joinButton: {
        flex: 1,
        backgroundColor: colors.primary,
        borderRadius: 12,
        paddingVertical: 14,
        alignItems: 'center',
    },
    joinButtonText: {
        color: colors.textPrimary,
        fontWeight: '700',
        fontSize: 16,
    },
    leaveButton: {
        flex: 1,
        backgroundColor: colors.card,
        borderRadius: 12,
        paddingVertical: 14,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.error,
    },
    leaveButtonText: {
        color: colors.error,
        fontWeight: '700',
        fontSize: 16,
    },
    rsvpRow: {
        marginBottom: 16,
    },
    rsvpButtons: {
        flexDirection: 'row',
        gap: 8,
        flexWrap: 'wrap',
    },
    rsvpButton: {
        backgroundColor: colors.card,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderWidth: 1,
        borderColor: colors.cardBorder,
    },
    rsvpButtonActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    rsvpButtonText: {
        color: colors.textSecondary,
        fontSize: 13,
        fontWeight: '600',
    },
    rsvpButtonTextActive: {
        color: colors.textPrimary,
    },
    creatorActions: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 20,
    },
    editButton: {
        flex: 1,
        backgroundColor: colors.card,
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.primary,
    },
    editButtonText: {
        color: colors.primary,
        fontWeight: '700',
        fontSize: 14,
    },
    deleteButton: {
        flex: 1,
        backgroundColor: colors.card,
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.error,
    },
    deleteButtonText: {
        color: colors.error,
        fontWeight: '700',
        fontSize: 14,
    },
    participantsSection: {
        marginTop: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: 10,
    },
    inviteInput: { backgroundColor: colors.card, borderRadius: 10, borderWidth: 1, borderColor: colors.cardBorder, color: colors.textPrimary, padding: 12, marginBottom: 8 },
    inviteSearchButton: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary, borderRadius: 10, padding: 10, alignItems: 'center', marginBottom: 8 },
    inviteSearchText: { color: colors.primary, fontWeight: '700' },
    inviteResultRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 10, padding: 10, marginBottom: 6 },
    inviteButton: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
    inviteButtonText: { color: colors.textPrimary, fontWeight: '700' },
    participantRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.card,
        borderRadius: 10,
        padding: 10,
        marginBottom: 6,
        borderWidth: 1,
        borderColor: colors.cardBorder,
    },
    avatar: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    avatarText: {
        color: colors.textPrimary,
        fontWeight: '700',
        fontSize: 14,
    },
    participantName: {
        flex: 1,
        color: colors.textPrimary,
        fontSize: 14,
        fontWeight: '500',
    },
    rsvpLabel: {
        color: colors.textSecondary,
        fontSize: 12,
    },
})
