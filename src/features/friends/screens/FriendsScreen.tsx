import React, { useContext, useEffect, useState } from 'react'
import {
    ActivityIndicator, RefreshControl, ScrollView, StyleSheet,
    Image, Text, TextInput, TouchableOpacity, View,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigation } from '@react-navigation/native'
import { createConversation } from '@/features/messaging/api/messaging.api'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import {
    acceptFriendRequest, blockUser, cancelFriendRequest, declineFriendRequest,
    discoverFriends, FriendRequest, FriendUser, getBlockedUsers,
    getFriends, getIncomingFriendRequests, getOutgoingFriendRequests,
    removeFriend, sendFriendRequest, unblockUser,
} from '../api/friends.api'

type FriendsTab = 'friends' | 'requests' | 'discover' | 'blocked'

const displayName = (user: { displayName?: string | null; username: string }) =>
    user.displayName?.trim() || user.username

function Avatar({ user }: { user: { displayName?: string | null; username: string; avatarUrl?: string | null } }) {
    const [imageFailed, setImageFailed] = useState(false)
    const initial = displayName(user).charAt(0).toUpperCase() || '?'
    const avatarUrl = user.avatarUrl?.trim()
    const validAvatarUrl = avatarUrl && /^https?:\/\//i.test(avatarUrl) ? avatarUrl : null
    return (
        <View style={styles.avatar}>
            {validAvatarUrl && !imageFailed ? (
                <Image source={{ uri: validAvatarUrl }} style={styles.avatarImage} onError={() => setImageFailed(true)} accessibilityLabel={`Immagine profilo di ${displayName(user)}`} />
            ) : <Text style={styles.avatarText}>{initial}</Text>}
        </View>
    )
}

function ActionButton({ label, onPress, secondary = false, danger = false, disabled = false }: {
    label: string; onPress: () => void; secondary?: boolean; danger?: boolean; disabled?: boolean
}) {
    return (
        <TouchableOpacity
            style={[styles.actionButton, secondary && styles.secondaryButton, danger && styles.dangerButton, disabled && styles.disabledButton]}
            onPress={onPress}
            disabled={disabled}
            activeOpacity={0.75}
        >
            <Text style={[styles.actionText, secondary && styles.secondaryText, danger && styles.dangerText]}>{label}</Text>
        </TouchableOpacity>
    )
}

export default function FriendsScreen() {
    const auth = useContext(AuthContext)
    const { showSuccess, showError, showConfirm } = useGlobalAlert()
    const navigation = useNavigation<any>()
    const userId = auth?.user?.id ?? ''
    const queryClient = useQueryClient()
    const [tab, setTab] = useState<FriendsTab>('friends')
    const [search, setSearch] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [busyUserId, setBusyUserId] = useState<string | null>(null)

    useEffect(() => {
        const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300)
        return () => clearTimeout(timeout)
    }, [search])

    const friends = useQuery({ queryKey: ['friends', userId], queryFn: () => getFriends(userId), enabled: !!userId })
    const incoming = useQuery({ queryKey: ['friendRequestsIncoming', userId], queryFn: () => getIncomingFriendRequests(userId), enabled: !!userId })
    const outgoing = useQuery({ queryKey: ['friendRequestsOutgoing', userId], queryFn: () => getOutgoingFriendRequests(userId), enabled: !!userId })
    const suggestions = useQuery({
        queryKey: ['friendSuggestions', userId, debouncedSearch],
        queryFn: () => discoverFriends(userId, debouncedSearch),
        enabled: !!userId && tab === 'discover' && (!debouncedSearch || debouncedSearch.length >= 2),
    })
    const blocked = useQuery({ queryKey: ['friendsBlocked', userId], queryFn: () => getBlockedUsers(userId), enabled: !!userId && tab === 'blocked' })

    const refreshCurrent = async () => {
        if (tab === 'friends') await friends.refetch()
        else if (tab === 'requests') await Promise.all([incoming.refetch(), outgoing.refetch()])
        else if (tab === 'discover' && (!debouncedSearch || debouncedSearch.length >= 2)) await suggestions.refetch()
        else if (tab === 'blocked') await blocked.refetch()
    }
    const invalidateAll = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['friends', userId] }),
            queryClient.invalidateQueries({ queryKey: ['friendRequestsIncoming', userId] }),
            queryClient.invalidateQueries({ queryKey: ['friendRequestsOutgoing', userId] }),
            queryClient.invalidateQueries({ queryKey: ['friendSuggestions', userId] }),
            queryClient.invalidateQueries({ queryKey: ['friendsBlocked', userId] }),
        ])
    }

    const runAction = async (targetId: string, action: () => Promise<unknown>, successMessage: string) => {
        setBusyUserId(targetId)
        try {
            await action()
            await invalidateAll()
            if (successMessage) showSuccess('Amici', successMessage)
        } catch (error: any) {
            showError('Operazione non riuscita', error?.message || 'Riprova tra poco.')
        } finally {
            setBusyUserId(null)
        }
    }

    const openChat = async (friend: FriendUser) => {
        setBusyUserId(friend.id)
        try {
            const conversation = await createConversation({
                title: displayName(friend),
                participantIds: [userId, friend.id],
            })
            navigation.getParent()?.navigate('ChatScreen', { conversationId: conversation.id })
        } catch (error: any) {
            showError('Chat non disponibile', error?.message || 'Impossibile aprire la conversazione.')
        } finally {
            setBusyUserId(null)
        }
    }

    const confirm = (title: string, message: string, action: () => void) =>
        showConfirm(title, message, 'Conferma', action, 'Annulla', 'error')

    const renderFriend = (friend: FriendUser) => (
        <View key={friend.id} style={styles.personCard}>
            <Avatar user={friend} />
            <View style={styles.personInfo}>
                <Text style={styles.personName}>{displayName(friend)}</Text>
                <Text style={styles.username}>@{friend.username}</Text>
                {!!friend.bio && <Text style={styles.bio} numberOfLines={2}>{friend.bio}</Text>}
            </View>
            <View style={styles.actionsColumn}>
                <ActionButton label="Messaggia" onPress={() => openChat(friend)} disabled={busyUserId === friend.id} />
                <ActionButton label="Rimuovi" secondary onPress={() => confirm(
                    'Rimuovi amico', `Vuoi rimuovere ${displayName(friend)} dai tuoi amici?`,
                    () => runAction(friend.id, () => removeFriend(userId, friend.id), 'Amicizia rimossa.')
                )} disabled={busyUserId === friend.id} />
                <ActionButton label="Blocca" danger onPress={() => confirm(
                    'Blocca utente', `Non riceverai più richieste da ${displayName(friend)}. L'amicizia verrà rimossa.`,
                    () => runAction(friend.id, () => blockUser(userId, friend.id), 'Utente bloccato.')
                )} disabled={busyUserId === friend.id} />
            </View>
        </View>
    )

    const renderIncoming = (request: FriendRequest) => (
        <View key={request.requestId} style={styles.personCard}>
            <Avatar user={request} />
            <View style={styles.personInfo}>
                <Text style={styles.personName}>{displayName(request)}</Text>
                <Text style={styles.username}>@{request.username} · vuole aggiungerti</Text>
            </View>
            <View style={styles.actionsColumn}>
                <ActionButton label="Accetta" onPress={() => runAction(request.userId, () => acceptFriendRequest(userId, request.userId), 'Ora siete amici!')} disabled={busyUserId === request.userId} />
                <ActionButton label="Rifiuta" secondary onPress={() => runAction(request.userId, () => declineFriendRequest(userId, request.userId), '')} disabled={busyUserId === request.userId} />
            </View>
        </View>
    )

    const renderOutgoing = (request: FriendRequest) => (
        <View key={request.requestId} style={styles.personCard}>
            <Avatar user={request} />
            <View style={styles.personInfo}>
                <Text style={styles.personName}>{displayName(request)}</Text>
                <Text style={styles.username}>@{request.username} · richiesta inviata</Text>
            </View>
            <ActionButton label="Annulla" secondary onPress={() => runAction(request.userId, () => cancelFriendRequest(userId, request.userId), '')} disabled={busyUserId === request.userId} />
        </View>
    )

    const renderSuggestion = (person: FriendUser) => (
        <View key={person.id} style={styles.personCard}>
            <Avatar user={person} />
            <View style={styles.personInfo}>
                <Text style={styles.personName}>{displayName(person)}</Text>
                <Text style={styles.username}>@{person.username}</Text>
                {!!person.bio && <Text style={styles.bio} numberOfLines={2}>{person.bio}</Text>}
            </View>
            <ActionButton
                label={busyUserId === person.id ? 'Invio...' : 'Aggiungi'}
                onPress={() => runAction(person.id, () => sendFriendRequest(userId, person.id), 'Richiesta di amicizia inviata.')}
                disabled={busyUserId === person.id}
            />
        </View>
    )

    const renderBlocked = (person: FriendUser) => (
        <View key={person.id} style={styles.personCard}>
            <Avatar user={person} />
            <View style={styles.personInfo}>
                <Text style={styles.personName}>{displayName(person)}</Text>
                <Text style={styles.username}>@{person.username} · bloccato</Text>
            </View>
            <ActionButton label="Sblocca" secondary onPress={() => runAction(person.id, () => unblockUser(userId, person.id), 'Utente sbloccato.')} disabled={busyUserId === person.id} />
        </View>
    )

    const isLoading = tab === 'friends' ? friends.isLoading
        : tab === 'requests' ? incoming.isLoading || outgoing.isLoading
        : tab === 'discover' ? suggestions.isLoading
        : blocked.isLoading
    const hasError = tab === 'friends' ? friends.isError
        : tab === 'requests' ? incoming.isError || outgoing.isError
        : tab === 'discover' ? suggestions.isError
        : blocked.isError

    const emptyText = tab === 'friends' ? 'Ancora nessun amico. Vai su Scopri e trova altri giocatori.'
        : tab === 'requests' ? 'Non hai richieste in sospeso.'
        : tab === 'discover' ? 'Nessun giocatore trovato. Prova con un altro nome.'
        : 'Non hai utenti bloccati.'

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text accessibilityRole="header" style={styles.title}>La tua rete MVPiQ</Text>
                <Text style={styles.subtitle}>Trova compagni, crea amicizie e organizza la prossima partita.</Text>
            </View>
            <View style={styles.tabs}>
                {([
                    ['friends', `Amici ${friends.data?.length ?? ''}`],
                    ['requests', `Richieste ${incoming.data?.length ? `(${incoming.data.length})` : ''}`],
                    ['discover', 'Scopri'],
                    ['blocked', 'Bloccati'],
                ] as [FriendsTab, string][]).map(([key, label]) => (
                    <TouchableOpacity key={key} style={[styles.tab, tab === key && styles.tabActive]} onPress={() => setTab(key)} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: tab === key }}>
                        <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
                    </TouchableOpacity>
                ))}
            </View>
            {tab === 'discover' && (
                <View style={styles.searchBox}>
                    <TextInput
                        value={search}
                        onChangeText={setSearch}
                        placeholder="Cerca per nome o username..."
                        placeholderTextColor={colors.textSecondary}
                        autoCapitalize="none"
                        style={styles.searchInput}
                        returnKeyType="search"
                    />
                </View>
            )}
            <ScrollView
                contentContainerStyle={styles.list}
                refreshControl={<RefreshControl refreshing={tab === 'friends' ? friends.isFetching : tab === 'requests' ? incoming.isFetching || outgoing.isFetching : tab === 'discover' ? suggestions.isFetching : blocked.isFetching} onRefresh={refreshCurrent} tintColor={colors.primary} />}
            >
                {isLoading ? (
                    <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /><Text style={styles.helper}>Caricamento...</Text></View>
                ) : hasError ? (
                    <View style={styles.center}><Text style={styles.error}>Non riesco a caricare questa sezione.</Text><ActionButton label="Riprova" secondary onPress={() => void refreshCurrent()} /></View>
                ) : tab === 'friends' ? (
                    friends.data?.length ? friends.data.map(renderFriend) : <EmptyState text={emptyText} />
                ) : tab === 'requests' ? (
                    <>
                        {!!incoming.data?.length && <Text style={styles.sectionTitle}>Da accettare ({incoming.data.length})</Text>}
                        {incoming.data?.map(renderIncoming)}
                        {!!outgoing.data?.length && <Text style={styles.sectionTitle}>Inviate ({outgoing.data.length})</Text>}
                        {outgoing.data?.map(renderOutgoing)}
                        {!incoming.data?.length && !outgoing.data?.length && <EmptyState text={emptyText} />}
                    </>
                ) : tab === 'discover' ? (
                    debouncedSearch.length > 0 && debouncedSearch.length < 2 ? <EmptyState text="Inserisci almeno 2 caratteri per cercare." />
                    : suggestions.data?.length ? suggestions.data.map(renderSuggestion) : <EmptyState text={emptyText} />
                ) : (
                    blocked.data?.length ? blocked.data.map(renderBlocked) : <EmptyState text={emptyText} />
                )}
            </ScrollView>
        </View>
    )
}

function EmptyState({ text }: { text: string }) {
    return <View style={styles.empty}><Text style={styles.emptyIcon}>🏀</Text><Text style={styles.emptyText}>{text}</Text></View>
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 14 },
    title: { color: colors.textPrimary, fontSize: 23, fontWeight: '800' },
    subtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 5 },
    tabs: { flexDirection: 'row', paddingHorizontal: 10, paddingBottom: 10, gap: 5 },
    tab: { flex: 1, paddingVertical: 9, paddingHorizontal: 3, borderRadius: 9, backgroundColor: colors.card, alignItems: 'center', borderWidth: 1, borderColor: colors.cardBorder },
    tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    tabText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
    tabTextActive: { color: '#fff' },
    searchBox: { paddingHorizontal: 16, paddingBottom: 10 },
    searchInput: { backgroundColor: colors.card, color: colors.textPrimary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: colors.cardBorder },
    list: { padding: 14, paddingBottom: 40 },
    personCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, marginBottom: 9, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
    avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
    avatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },
    avatarImage: { width: '100%', height: '100%', borderRadius: 22 },
    personInfo: { flex: 1, minWidth: 0 },
    personName: { color: colors.textPrimary, fontWeight: '700', fontSize: 14 },
    username: { color: colors.textSecondary, fontSize: 11, marginTop: 3 },
    bio: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },
    actionsColumn: { gap: 5, marginLeft: 8 },
    actionButton: { backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, alignItems: 'center', marginLeft: 6 },
    secondaryButton: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.cardBorder },
    dangerButton: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#dc5555' },
    disabledButton: { opacity: 0.5 },
    actionText: { color: '#fff', fontSize: 11, fontWeight: '700' },
    secondaryText: { color: colors.textSecondary },
    dangerText: { color: '#ef7777' },
    sectionTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800', marginTop: 8, marginBottom: 10 },
    center: { paddingVertical: 50, alignItems: 'center' },
    helper: { color: colors.textSecondary, marginTop: 10 },
    error: { color: '#ef7777', textAlign: 'center', paddingHorizontal: 20 },
    empty: { alignItems: 'center', paddingHorizontal: 22, paddingVertical: 55 },
    emptyIcon: { fontSize: 38, marginBottom: 12 },
    emptyText: { color: colors.textSecondary, fontSize: 14, lineHeight: 21, textAlign: 'center' },
})
