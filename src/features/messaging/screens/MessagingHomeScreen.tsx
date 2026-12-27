// src/features/messaging/screens/MessagingHomeScreen.tsx

import React, { useContext, useState } from 'react'
import {
    View, Text, ScrollView, StyleSheet,
    TouchableOpacity, ActivityIndicator, Image, RefreshControl,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { useMessaging } from '../hooks/useMessaging'
import { Conversation, getOtherParticipant } from '../types/messaging.types'
import { MainStackParamList } from '@/app/navigation/types'
import { colors } from '@/shared/theme/colors'
import { ScreenHeader } from '@/shared/components/ScreenHeader'
import { AppTextField } from '@/shared/components/AppTextField'
import { AppButton } from '@/shared/components/AppButton'
import { EmptyState } from '@/shared/components/EmptyState'
import { ErrorMessage } from '@/shared/components/ErrorMessage'

export default function MessagingHomeScreen() {
    const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>()
    const auth = useContext(AuthContext)
    const currentUserId = auth?.user?.id ?? ''
    const { conversations, loading, conversationsError, refreshConversations } = useMessaging()
    const [refreshing, setRefreshing] = useState(false)
    const onRefresh = async () => { setRefreshing(true); try { await refreshConversations() } finally { setRefreshing(false) } }
    const [searchQuery, setSearchQuery] = useState('')

    const filteredConversations = conversations.filter(conv => {
        const other = getOtherParticipant(conv, currentUserId)
        const name = other?.displayName || other?.username || conv.title || ''
        return name.toLowerCase().includes(searchQuery.toLowerCase())
    })

    const formatTime = (dateString?: string) => {
        if (!dateString) return ''
        const date = new Date(dateString)
        const diffH = (Date.now() - date.getTime()) / 3600000
        if (diffH < 1) return 'Ora'
        if (diffH < 24) return `${Math.floor(diffH)}h fa`
        if (diffH < 48) return 'Ieri'
        return date.toLocaleDateString('it-IT', { day: 'numeric', month: 'numeric' })
    }

    const formatLastMessage = (message: any) => {
        if (!message) return 'Nessun messaggio'
        const content = message.content || ''
        return content.length > 40 ? content.substring(0, 40) + '...' : content
    }

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        )
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <ScreenHeader title="Messaggi" subtitle="Le tue conversazioni con atleti e professionisti." />
                <AppButton label="Nuova chat" onPress={() => navigation.navigate('NewChat')} size="small" fullWidth={false} accessibilityLabel="Nuova conversazione" />
            </View>

            <View style={styles.searchContainer}>
                <AppTextField placeholder="Cerca conversazioni..." value={searchQuery} onChangeText={setSearchQuery} accessibilityLabel="Cerca conversazioni" />
            </View>

            <ScrollView style={styles.conversationsList} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
                {conversationsError && <ErrorMessage message="Impossibile caricare le conversazioni." onRetry={() => { void onRefresh() }} />}
                {!conversationsError && filteredConversations.map(conversation => {
                    // ✅ Fix: usa getOtherParticipant con l'userId corrente
                    const other = getOtherParticipant(conversation, currentUserId)
                    const displayName = conversation.title?.startsWith('Evento:')
                        ? conversation.title
                        : other?.displayName || other?.username || conversation.title || 'Sconosciuto'
                    const initial = displayName[0]?.toUpperCase() ?? '?'

                    return (
                        <TouchableOpacity
                            key={conversation.id}
                            style={styles.conversationItem}
                            accessibilityRole="button"
                            accessibilityLabel={`Apri conversazione con ${displayName}${(conversation.unreadCount ?? 0) > 0 ? ', messaggi non letti' : ''}`}
                            onPress={async () => {
                                navigation.navigate('ChatScreen', { conversationId: conversation.id })
                            }}
                        >
                            <View style={styles.avatarContainer}>
                                {other?.avatarUrl ? (
                                    <Image source={{ uri: other.avatarUrl }} style={styles.avatar} />
                                ) : (
                                    <View style={styles.avatarPlaceholder}>
                                        <Text style={styles.avatarText}>{initial}</Text>
                                    </View>
                                )}
                                {other?.isOnline && <View style={styles.onlineIndicator} />}
                            </View>

                            <View style={styles.conversationContent}>
                                <View style={styles.conversationHeader}>
                                    <Text style={styles.participantName}>{displayName}</Text>
                                    <Text style={styles.messageTime}>
                                        {formatTime(conversation.lastMessage?.createdAt)}
                                    </Text>
                                </View>
                                <View style={styles.conversationFooter}>
                                    <Text style={styles.lastMessage} numberOfLines={1}>
                                        {formatLastMessage(conversation.lastMessage)}
                                    </Text>
                                    {(conversation.unreadCount ?? 0) > 0 && (
                                        <View style={styles.unreadBadge}>
                                            <Text style={styles.unreadCount}>
                                                {(conversation.unreadCount ?? 0) > 99 ? '99+' : conversation.unreadCount}
                                            </Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        </TouchableOpacity>
                    )
                })}

                {!conversationsError && filteredConversations.length === 0 && (
                    <EmptyState
                        variant="card"
                        icon="💬"
                        title={searchQuery ? 'Nessuna conversazione trovata' : 'Nessuna conversazione'}
                        description={searchQuery ? 'Prova a modificare i termini di ricerca.' : 'Inizia una conversazione con un atleta o un professionista.'}
                        actionLabel={searchQuery ? undefined : 'Inizia una conversazione'}
                        onAction={searchQuery ? undefined : () => navigation.navigate('NewChat')}
                    />
                )}
            </ScrollView>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0B0F1A' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingBottom: 10, gap: 12 },
    searchContainer: { paddingHorizontal: 20, paddingBottom: 10 },
    conversationsList: { flex: 1, paddingHorizontal: 20 },
    conversationItem: { flexDirection: 'row', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    avatarContainer: { marginRight: 12, position: 'relative' },
    avatar: { width: 50, height: 50, borderRadius: 25 },
    avatarPlaceholder: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.disabled, justifyContent: 'center', alignItems: 'center' },
    avatarText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
    onlineIndicator: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.success, borderWidth: 2, borderColor: colors.background },
    conversationContent: { flex: 1, justifyContent: 'center' },
    conversationHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
    participantName: { color: 'white', fontSize: 16, fontWeight: '600', flex: 1 },
    messageTime: { color: colors.textMuted, fontSize: 12 },
    conversationFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    lastMessage: { color: colors.textSecondary, fontSize: 14, flex: 1, marginRight: 8 },
    unreadBadge: { backgroundColor: '#F97316', borderRadius: 10, minWidth: 20, height: 20, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
    unreadCount: { color: 'white', fontSize: 12, fontWeight: 'bold' },

})
