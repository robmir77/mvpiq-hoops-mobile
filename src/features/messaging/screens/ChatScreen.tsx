// src/features/messaging/screens/ChatScreen.tsx

import React, { useState, useRef, useEffect, useContext } from 'react'
import {
    View, Text, ScrollView, StyleSheet,
    KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native'
import { useRoute, useNavigation } from '@react-navigation/native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { useMessaging } from '../hooks/useMessaging'
import { Message, getOtherParticipant } from '../types/messaging.types'
import { colors } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { ScreenHeader } from '@/shared/components/ScreenHeader'
import { AppTextField } from '@/shared/components/AppTextField'
import { AppButton } from '@/shared/components/AppButton'
import { ErrorMessage } from '@/shared/components/ErrorMessage'

export default function ChatScreen() {
    const route = useRoute()
    const navigation = useNavigation()
    const auth = useContext(AuthContext)
    const { conversationId } = route.params as { conversationId: string }
    const { messages, currentConversation, sendNewMessage, loadConversationById, conversationLoading, conversationError, messagesError, refreshMessages } = useMessaging()
    const [newMessage, setNewMessage] = useState('')
    const [sending, setSending] = useState(false)
    const scrollViewRef = useRef<ScrollView>(null)

    const currentUserId = auth?.user?.id ?? ''
    const { showError } = useGlobalAlert()

    useEffect(() => {
        void loadConversationById(conversationId).catch(() => undefined)
    }, [conversationId])

    useEffect(() => {
        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100)
    }, [messages])

    // ✅ Fix: confronta senderId con l'ID dell'utente autenticato
    const isMyMessage = (message: Message): boolean =>
        message.senderId === currentUserId

    // ✅ Fix: usa getOtherParticipant per trovare il nome dell'altro
    const getHeaderTitle = (): string => {
        if (!currentConversation) return 'Chat'
        if (currentConversation.title?.startsWith('Evento:')) return currentConversation.title
        const other = getOtherParticipant(currentConversation, currentUserId)
        return other?.displayName || other?.username || currentConversation.title || 'Chat'
    }

    const handleSend = async () => {
        if (!newMessage.trim()) return
        setSending(true)
        try {
            await sendNewMessage(
                { receiverId: '', content: newMessage.trim(), type: 'TEXT' },
                conversationId
            )
            setNewMessage('')
        } catch (e) {
            console.error('Errore invio:', e)
            showError('Invio non riuscito', 'Il messaggio non è stato inviato. Controlla la connessione e riprova.')
        } finally {
            setSending(false)
        }
    }

    const formatTime = (dateString: string) =>
        new Date(dateString).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })

    if (!currentConversation && conversationLoading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        )
    }

    if (!currentConversation && conversationError) {
        return (
            <ErrorMessage message="Impossibile caricare la conversazione." onRetry={() => { void loadConversationById(conversationId).catch(() => undefined) }} />
        )
    }

    if (!currentConversation) return <View style={styles.center}><ActivityIndicator size="large" color="#F97316" /></View>

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <View style={styles.header}>
                <ScreenHeader title={getHeaderTitle()} onBack={() => navigation.goBack()} align="center" />
            </View>

            <ScrollView
                ref={scrollViewRef}
                style={styles.messagesList}
                contentContainerStyle={styles.messagesContainer}
            >
                {messagesError && (
                    <View accessibilityRole="alert" style={styles.messageError}>
                        <Text style={styles.msgText}>Impossibile caricare i messaggi.</Text>
                        <AppButton label="Riprova" onPress={() => { void refreshMessages(conversationId) }} variant="outline" size="small" fullWidth={false} />
                    </View>
                )}
                {messages.map(message => {
                    const mine = isMyMessage(message)
                    return (
                        <View key={message.id} style={[styles.msgWrap, mine ? styles.myWrap : styles.otherWrap]}>
                            <View style={[styles.bubble, mine ? styles.myBubble : styles.otherBubble]}>
                                <Text style={styles.msgText}>{message.content}</Text>
                                <Text style={[styles.msgTime, mine ? styles.myTime : styles.otherTime]}>
                                    {formatTime(message.createdAt)}
                                </Text>
                            </View>
                        </View>
                    )
                })}
            </ScrollView>

            <View style={styles.inputContainer}>
                <AppTextField
                    containerStyle={styles.messageField}
                    inputStyle={styles.textInput}
                    placeholder="Scrivi un messaggio..."
                    value={newMessage}
                    onChangeText={setNewMessage}
                    multiline
                    maxLength={1000}
                    accessibilityLabel="Scrivi un messaggio"
                />
                <AppButton label="Invia" onPress={handleSend} loading={sending} disabled={!newMessage.trim()} size="small" fullWidth={false} style={styles.sendButton} accessibilityLabel="Invia messaggio" />
            </View>
        </KeyboardAvoidingView>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0B0F1A' },
    header: { paddingHorizontal: 16, paddingTop: 12, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    messagesList: { flex: 1 },
    messagesContainer: { padding: 16 },
    msgWrap: { marginVertical: 4 },
    myWrap: { alignItems: 'flex-end' },
    otherWrap: { alignItems: 'flex-start' },
    bubble: { maxWidth: '80%', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18 },
    myBubble: { backgroundColor: colors.primary },
    otherBubble: { backgroundColor: colors.cardElevated },
    msgText: { color: 'white', fontSize: 16, lineHeight: 20 },
    msgTime: { fontSize: 11, marginTop: 4 },
    myTime: { color: 'rgba(255,255,255,0.7)', textAlign: 'right' },
    otherTime: { color: colors.textMuted },
    inputContainer: { flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: colors.cardBorder, alignItems: 'flex-end', gap: 8 },
    messageField: { flex: 1, marginBottom: 0 },
    textInput: { minHeight: 44, maxHeight: 100, textAlignVertical: 'center' },
    sendButton: { minWidth: 76, marginBottom: 0 },
    messageError: { paddingVertical: 12, alignItems: 'center' },
})
