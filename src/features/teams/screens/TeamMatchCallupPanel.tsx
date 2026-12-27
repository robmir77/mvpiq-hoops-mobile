import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { colors } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import {
    createTeamMatchCallup,
    cancelTeamMatchCallup,
    getTeamMatchCallup,
    getTeamMatchCallupHistory,
    publishTeamMatchCallup,
    respondToTeamMatchCallup,
    TeamMatch,
    TeamMatchCallup,
    TeamMatchCallupPlayer,
    TeamMember,
    updateTeamMatchCallup,
    CallupLineupRole,
} from '../api/organizationTeams.api'

type Props = {
    teamId: string
    matches: TeamMatch[]
    members: TeamMember[]
    currentUserId?: string
    canManage: boolean
    initialMatchId?: string | null
    initialMatchKey?: string | null
}

export default function TeamMatchCallupPanel({ teamId, matches, members, currentUserId, canManage, initialMatchId, initialMatchKey }: Props) {
    const queryClient = useQueryClient()
    const { showSuccess, showError, showInfo, showWarning } = useGlobalAlert()
    const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null)
    const handledInitialMatchKey = useRef<string | null>(null)
    useEffect(() => {
        if (!initialMatchId || !matches.some(match => match.id === initialMatchId)) return
        const key = initialMatchKey ?? initialMatchId
        if (handledInitialMatchKey.current === key) return
        handledInitialMatchKey.current = key
        setExpandedMatchId(initialMatchId)
    }, [initialMatchId, initialMatchKey, matches])
    const [notes, setNotes] = useState('')
    const [selected, setSelected] = useState<Record<string, CallupLineupRole>>({})

    const callupQuery = useQuery({
        queryKey: ['teams', teamId, 'matches', expandedMatchId, 'callup'],
        queryFn: () => getTeamMatchCallup(teamId, expandedMatchId as string),
        enabled: !!expandedMatchId,
        retry: false,
    })
    const callup = callupQuery.data
    const historyQuery = useQuery({
        queryKey: ['teams', teamId, 'matches', expandedMatchId, 'callup', 'history'],
        queryFn: () => getTeamMatchCallupHistory(teamId, expandedMatchId as string),
        enabled: !!expandedMatchId && canManage && (callup?.status === 'PUBLISHED' || callup?.status === 'CANCELLED'),
        retry: false,
    })

    useEffect(() => {
        if (!callup) return
        setNotes(callup.notes ?? '')
        setSelected(Object.fromEntries(callup.players.map(player => [player.membershipId, player.lineupRole])))
    }, [callup?.id, callup?.status, callup?.players])

    const refresh = async () => {
        await queryClient.invalidateQueries({ queryKey: ['teams', teamId, 'matches'] })
        await queryClient.invalidateQueries({ queryKey: ['teams', teamId, 'matches', expandedMatchId, 'callup'] })
    }

    const createMutation = useMutation({
        mutationFn: () => createTeamMatchCallup(teamId, expandedMatchId as string, notes),
        onSuccess: async () => { await refresh(); showSuccess('Bozza creata', 'Ora puoi selezionare i giocatori convocati.') },
        onError: error => showError('Creazione non riuscita', (error as any)?.response?.data?.message || 'Non è stato possibile creare la bozza.'),
    })
    const saveMutation = useMutation({
        mutationFn: () => updateTeamMatchCallup(teamId, expandedMatchId as string, {
            notes,
            players: Object.entries(selected).map(([membershipId, lineupRole]) => ({ membershipId, lineupRole })),
        }),
        onSuccess: async () => { await refresh(); showSuccess('Bozza salvata', 'La convocazione è stata aggiornata.') },
        onError: error => showError('Salvataggio non riuscito', (error as any)?.response?.data?.message || 'Non è stato possibile salvare la bozza.'),
    })
    const publishMutation = useMutation({
        mutationFn: async () => {
            await updateTeamMatchCallup(teamId, expandedMatchId as string, {
                notes,
                players: Object.entries(selected).map(([membershipId, lineupRole]) => ({ membershipId, lineupRole })),
            })
            try {
                return await publishTeamMatchCallup(teamId, expandedMatchId as string)
            } catch (error) {
                const original = error as any
                const stagedError = new Error(original?.response?.data?.message || original?.message || 'Pubblicazione non riuscita.')
                Object.assign(stagedError, { callupDraftSaved: true, response: original?.response })
                throw stagedError
            }
        },
        onSuccess: async () => { await refresh(); showSuccess('Convocazione pubblicata', 'I giocatori possono ora comunicare la propria disponibilità.') },
        onError: async error => {
            await queryClient.invalidateQueries({ queryKey: ['teams', teamId, 'matches', expandedMatchId, 'callup'] })
            const saved = (error as any)?.callupDraftSaved === true
            const detail = (error as any)?.response?.data?.message || (error as any)?.message || 'Non è stato possibile completare la pubblicazione.'
            showError(
                saved ? 'Bozza salvata, pubblicazione non riuscita' : 'Salvataggio o pubblicazione non riusciti',
                saved
                    ? detail + ' La bozza è stata conservata: puoi riprovare la pubblicazione senza reinserire i giocatori.'
                    : detail
            )
        },
    })
    const cancelMutation = useMutation({
        mutationFn: () => cancelTeamMatchCallup(teamId, expandedMatchId as string),
        onSuccess: async () => { await refresh(); await queryClient.invalidateQueries({ queryKey: ['teams', teamId, 'matches', expandedMatchId, 'callup', 'history'] }); showSuccess('Convocazione annullata', 'La convocazione è stata annullata.') },
        onError: error => showError('Annullamento non riuscito', (error as any)?.response?.data?.message || 'Non è stato possibile annullare la convocazione.'),
    })
    const responseMutation = useMutation({
        mutationFn: (response: 'AVAILABLE' | 'UNAVAILABLE') =>
            respondToTeamMatchCallup(teamId, expandedMatchId as string, response),
        onSuccess: async () => { await refresh(); showSuccess('Risposta registrata', 'La tua disponibilità è stata aggiornata.') },
        onError: error => showError('Risposta non salvata', (error as any)?.response?.data?.message || 'Non è stato possibile registrare la risposta.'),
    })

    const busy = createMutation.isPending || saveMutation.isPending || publishMutation.isPending || responseMutation.isPending || cancelMutation.isPending
    const selectedCount = Object.keys(selected).length

    const togglePlayer = (member: TeamMember) => {
        setSelected(current => {
            const next = { ...current }
            if (next[member.id]) delete next[member.id]
            else next[member.id] = 'UNASSIGNED'
            return next
        })
    }

    const changeLineupRole = (membershipId: string, role: CallupLineupRole) =>
        setSelected(current => ({ ...current, [membershipId]: role }))

    const publish = () => {
        if (selectedCount === 0) {
            showInfo('Convocazione vuota', 'Seleziona almeno un giocatore prima di pubblicare.')
            return
        }
        showWarning('Pubblicare la convocazione?', 'Dopo la pubblicazione i giocatori potranno rispondere. La bozza non sarà più modificabile.', () => publishMutation.mutate())
    }

    const currentPlayer = useMemo(
        () => callup?.players.find(player => player.userId === currentUserId),
        [callup?.players, currentUserId]
    )

    return (
        <View style={styles.card}>
            <View style={styles.header}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Convocazioni</Text>
                    <Text style={styles.subtitle}>Crea e gestisci le convocazioni collegate alle partite.</Text>
                </View>
            </View>
            {matches.filter(match => match.status !== 'CANCELLED').map(match => {
                const expanded = expandedMatchId === match.id
                return (
                    <View key={match.id} style={styles.matchBlock}>
                        <TouchableOpacity style={styles.matchHeader} onPress={() => setExpandedMatchId(expanded ? null : match.id)} accessibilityRole="button" accessibilityLabel={"Convocazione contro " + match.opponentName + ", " + new Date(match.startsAt).toLocaleString("it-IT")} accessibilityHint={expanded ? "Chiude i dettagli della convocazione." : "Apre i dettagli della convocazione."} accessibilityState={{ expanded }}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.matchTitle}>{match.opponentName}</Text>
                                <Text style={styles.meta}>{new Date(match.startsAt).toLocaleDateString('it-IT')} · {new Date(match.startsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</Text>
                            </View>
                            <Text style={styles.action}>{expanded ? 'Chiudi' : 'Apri'}</Text>
                        </TouchableOpacity>
                        {expanded ? (
                            <View style={styles.body}>
                                {callupQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
                                {callupQuery.isError ? (
                                    <View>
                                        <Text style={styles.error}>Non è stato possibile caricare la convocazione.</Text>
                                        <TouchableOpacity style={styles.secondary} onPress={() => callupQuery.refetch()} disabled={callupQuery.isFetching} accessibilityRole="button" accessibilityLabel="Riprova caricamento convocazione">
                                            <Text style={styles.secondaryText}>{callupQuery.isFetching ? 'Caricamento…' : 'Riprova'}</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : null}
                                {callup && callup.status === 'NOT_CREATED' && canManage ? (
                                    <>
                                        <Text style={styles.meta}>Nessuna convocazione. Crea una bozza per iniziare.</Text>
                                        <TextInput style={styles.input} placeholder="Note per la squadra (opzionali)" placeholderTextColor={colors.textMuted} value={notes} onChangeText={setNotes} accessibilityLabel="Note per la convocazione" />
                                        <TouchableOpacity style={styles.primary} onPress={() => createMutation.mutate()} disabled={busy} accessibilityRole="button" accessibilityLabel="Crea bozza convocazione">
                                            <Text style={styles.primaryText}>{busy ? 'Attendi…' : 'Crea bozza'}</Text>
                                        </TouchableOpacity>
                                    </>
                                ) : null}
                                {callup && callup.status === 'DRAFT' && canManage ? (
                                    <>
                                        <Text style={styles.label}>Seleziona i giocatori</Text>
                                        {members.filter(member => member.membershipRole === 'PLAYER' && member.status === 'ACTIVE').map(member => {
                                            const role = selected[member.id]
                                            return (
                                                <View key={member.id} style={styles.playerRow}>
                                                    <TouchableOpacity style={styles.playerSelect} onPress={() => togglePlayer(member)} accessibilityRole="checkbox" accessibilityLabel={(member.displayName || member.username || "Giocatore") + (member.jerseyNumber != null ? ", numero " + member.jerseyNumber : "")} accessibilityState={{ checked: !!role }}>
                                                        <View style={[styles.check, !!role && styles.checked]}><Text style={styles.checkText}>{role ? '✓' : ''}</Text></View>
                                                        <View style={{ flex: 1 }}>
                                                            <Text style={styles.playerName}>{member.displayName || member.username || 'Giocatore'}{member.jerseyNumber != null ? ' · #' + member.jerseyNumber : ''}</Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                    {role ? (
                                                        <View style={styles.roleRow}>
                                                            {(['STARTER', 'SUBSTITUTE', 'UNASSIGNED'] as CallupLineupRole[]).map(value => (
                                                                <TouchableOpacity key={value} style={[styles.roleChip, role === value && styles.roleChipActive]} onPress={() => changeLineupRole(member.id, value)} accessibilityRole="radio" accessibilityLabel={value === "STARTER" ? "Titolare" : value === "SUBSTITUTE" ? "Riserva" : "Senza ruolo"} accessibilityState={{ selected: role === value }}>
                                                                    <Text style={[styles.roleText, role === value && styles.roleTextActive]}>{value === 'STARTER' ? 'Titolare' : value === 'SUBSTITUTE' ? 'Riserva' : '—'}</Text>
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                    ) : null}
                                                </View>
                                            )
                                        })}
                                        <TextInput style={[styles.input, styles.multiline]} multiline placeholder="Note per la convocazione" placeholderTextColor={colors.textMuted} value={notes} onChangeText={setNotes} accessibilityLabel="Note per la convocazione" />
                                        <View style={styles.actions}>
                                            <TouchableOpacity style={styles.secondary} onPress={() => saveMutation.mutate()} disabled={busy} accessibilityRole="button" accessibilityLabel="Salva bozza convocazione">
                                                <Text style={styles.secondaryText}>Salva bozza ({selectedCount})</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={styles.primary} onPress={publish} disabled={busy} accessibilityRole="button" accessibilityLabel="Pubblica convocazione">
                                                <Text style={styles.primaryText}>Pubblica</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </>
                                ) : null}
                                {callup && callup.status === 'PUBLISHED' ? (
                                    <>
                                        <Text style={styles.label}>Giocatori convocati ({callup.players.length})</Text>
                                        {callup.players.map(player => (
                                            <View key={player.id} style={styles.publishedPlayer}>
                                                <Text style={styles.playerName}>{player.displayName || player.username || 'Giocatore'}{player.jerseyNumber != null ? ' · #' + player.jerseyNumber : ''}</Text>
                                                <Text style={styles.meta}>{player.lineupRole === 'STARTER' ? 'Titolare' : player.lineupRole === 'SUBSTITUTE' ? 'Riserva' : 'Convocato'} · {player.responseStatus === 'AVAILABLE' ? 'Disponibile' : player.responseStatus === 'UNAVAILABLE' ? 'Non disponibile' : 'In attesa'}</Text>
                                            </View>
                                        ))}
                                        {canManage ? (
                                            <TouchableOpacity style={styles.danger} onPress={() => showWarning('Annullare la convocazione?', 'I giocatori non potranno più inviare o modificare la disponibilità.', () => cancelMutation.mutate())} disabled={busy} accessibilityRole="button" accessibilityLabel="Annulla convocazione">
                                                <Text style={styles.dangerText}>Annulla convocazione</Text>
                                            </TouchableOpacity>
                                        ) : null}
                                        {canManage ? (
                                            <View style={styles.history}>
                                                <Text style={styles.label}>Storico modifiche</Text>
                                                {historyQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
                                                {historyQuery.isError ? (
                                                    <View>
                                                        <Text style={styles.error}>Storico modifiche non disponibile.</Text>
                                                        <TouchableOpacity style={styles.secondary} onPress={() => historyQuery.refetch()} disabled={historyQuery.isFetching} accessibilityRole="button" accessibilityLabel="Riprova caricamento storico convocazione">
                                                            <Text style={styles.secondaryText}>{historyQuery.isFetching ? 'Caricamento…' : 'Riprova'}</Text>
                                                        </TouchableOpacity>
                                                    </View>
                                                ) : null}
                                                {historyQuery.isSuccess && historyQuery.data?.length === 0 ? <Text style={styles.meta}>Nessuna modifica registrata.</Text> : null}
                                                {(historyQuery.data || []).map(event => (
                                                    <Text key={event.id} style={styles.meta}>{new Date(event.createdAt).toLocaleString('it-IT')} · {event.eventType.replaceAll('_', ' ')}{event.actorName ? ' · ' + event.actorName : ''}</Text>
                                                ))}
                                            </View>
                                        ) : null}
                                        {currentPlayer ? (
                                            <>
                                                <Text style={styles.label}>La tua risposta</Text>
                                                <View style={styles.actions}>
                                                    <TouchableOpacity style={[styles.secondary, currentPlayer.responseStatus === 'AVAILABLE' && styles.selectedAction]} onPress={() => responseMutation.mutate('AVAILABLE')} disabled={busy} accessibilityRole="radio" accessibilityLabel="Ci sono" accessibilityState={{ selected: currentPlayer.responseStatus === 'AVAILABLE' }}>
                                                        <Text style={styles.secondaryText}>Ci sono</Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity style={[styles.secondary, currentPlayer.responseStatus === 'UNAVAILABLE' && styles.selectedAction]} onPress={() => responseMutation.mutate('UNAVAILABLE')} disabled={busy} accessibilityRole="radio" accessibilityLabel="Non ci sono" accessibilityState={{ selected: currentPlayer.responseStatus === 'UNAVAILABLE' }}>
                                                        <Text style={styles.secondaryText}>Non ci sono</Text>
                                                    </TouchableOpacity>
                                                </View>
                                            </>
                                        ) : null}
                                    </>
                                ) : null}
                                {callup && callup.status === 'CANCELLED' ? (
                                    <>
                                        <Text style={styles.meta}>Convocazione annullata.</Text>
                                        {canManage ? (
                                            <View style={styles.history}>
                                                <Text style={styles.label}>Storico modifiche</Text>
                                                {historyQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
                                                {historyQuery.isError ? (
                                                    <View>
                                                        <Text style={styles.error}>Storico modifiche non disponibile.</Text>
                                                        <TouchableOpacity style={styles.secondary} onPress={() => historyQuery.refetch()} disabled={historyQuery.isFetching} accessibilityRole="button" accessibilityLabel="Riprova caricamento storico convocazione">
                                                            <Text style={styles.secondaryText}>{historyQuery.isFetching ? 'Caricamento…' : 'Riprova'}</Text>
                                                        </TouchableOpacity>
                                                    </View>
                                                ) : null}
                                                {historyQuery.isSuccess && historyQuery.data?.length === 0 ? <Text style={styles.meta}>Nessuna modifica registrata.</Text> : null}
                                                {(historyQuery.data || []).map(event => (
                                                    <Text key={event.id} style={styles.meta}>{new Date(event.createdAt).toLocaleString('it-IT')} · {event.eventType.replace(/_/g, ' ')}{event.actorName ? ' · ' + event.actorName : ''}</Text>
                                                ))}
                                            </View>
                                        ) : null}
                                    </>
                                ) : null}
                            </View>
                        ) : null}
                    </View>
                )
            })}
            {matches.length === 0 ? <Text style={styles.meta}>Aggiungi prima una partita al calendario.</Text> : null}
        </View>
    )
}

const styles = StyleSheet.create({
    card: { backgroundColor: colors.cardElevated, borderRadius: 12, padding: 14, marginTop: 18, borderWidth: 1, borderColor: colors.cardBorder },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    title: { color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
    subtitle: { color: colors.textSecondary, fontSize: 11, marginTop: 3 },
    matchBlock: { borderTopWidth: 1, borderTopColor: colors.cardBorder },
    matchHeader: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
    matchTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
    meta: { color: colors.textSecondary, fontSize: 11, marginTop: 3 },
    action: { color: colors.primary, fontSize: 12, fontWeight: '700' },
    body: { paddingBottom: 12 },
    error: { color: colors.error, fontSize: 12, marginBottom: 8 },
    label: { color: colors.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 },
    input: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, padding: 10, color: colors.textPrimary, marginVertical: 6, fontSize: 13 },
    multiline: { minHeight: 65, textAlignVertical: 'top' },
    primary: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 13, alignItems: 'center', marginTop: 8 },
    primaryText: { color: colors.textPrimary, fontWeight: '700', fontSize: 12 },
    secondary: { flex: 1, borderWidth: 1, borderColor: colors.primary, borderRadius: 8, paddingVertical: 9, paddingHorizontal: 8, alignItems: 'center' },
    secondaryText: { color: colors.textPrimary, fontSize: 11, fontWeight: '700' },
    actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
    playerRow: { borderBottomWidth: 1, borderBottomColor: colors.cardBorder, paddingVertical: 9 },
    playerSelect: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: colors.disabled, alignItems: 'center', justifyContent: 'center' },
    checked: { backgroundColor: colors.primary, borderColor: colors.primary },
    checkText: { color: colors.textPrimary, fontWeight: '800' },
    playerName: { color: colors.textPrimary, fontSize: 12, fontWeight: '600' },
    roleRow: { flexDirection: 'row', gap: 6, marginTop: 8, marginLeft: 30, flexWrap: 'wrap' },
    roleChip: { borderWidth: 1, borderColor: colors.disabled, borderRadius: 16, paddingHorizontal: 9, paddingVertical: 5 },
    roleChipActive: { borderColor: colors.primary, backgroundColor: colors.primaryPressed },
    roleText: { color: colors.textSecondary, fontSize: 10 },
    roleTextActive: { color: colors.textPrimary, fontWeight: '700' },
    publishedPlayer: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    selectedAction: { backgroundColor: colors.primaryPressed },
    danger: { borderWidth: 1, borderColor: colors.error, borderRadius: 8, paddingVertical: 9, alignItems: 'center', marginTop: 10 },
    dangerText: { color: colors.error, fontSize: 11, fontWeight: '700' },
    history: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.cardBorder },
})
