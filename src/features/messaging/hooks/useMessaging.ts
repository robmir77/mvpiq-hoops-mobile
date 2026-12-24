// src/features/messaging/hooks/useMessaging.ts

import { useState, useEffect, useContext } from 'react'
import { AuthContext } from '@/features/auth/context/AuthContext'
import {
    getConversations,
    getMessages,
    getConversation,
    sendMessage,
    markMessagesAsRead,
    getConversationParticipants,
} from '../api/messaging.api'
import {
    Conversation,
    Message,
    SendMessagePayload,
    ConversationParticipant,
} from '../types/messaging.types'

export const useMessaging = () => {
    const auth = useContext(AuthContext)
    const [conversations, setConversations] = useState<Conversation[]>([])
    const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null)
    const [messages, setMessages] = useState<Message[]>([])
    const [loading, setLoading] = useState(true)
    const [conversationsError, setConversationsError] = useState(false)
    const [conversationLoading, setConversationLoading] = useState(false)
    const [conversationError, setConversationError] = useState(false)
    const [messagesError, setMessagesError] = useState(false)

    useEffect(() => {
        if (auth?.user?.id) {
            loadConversations()
        }
    }, [auth?.user?.id])

    const loadConversations = async () => {
        try {
            setConversationsError(false)
            setLoading(true)
            const userId = auth!.user!.id
            const raw = await getConversations(userId)

            // Per ogni conversazione, carica i partecipanti
            // (il BE non li include nella lista conversazioni)
            const enriched = await Promise.all(
                raw.map(async (conv: Conversation) => {
                    try {
                        const parts: ConversationParticipant[] = await getConversationParticipants(conv.id)
                        return { ...conv, participants: parts }
                    } catch {
                        return conv
                    }
                })
            )

            setConversations(enriched)
        } catch (error) {
            console.error('Error loading conversations:', error)
            setConversationsError(true)
        } finally {
            setLoading(false)
        }
    }

    const loadMessages = async (conversationId: string) => {
        try {
            setMessagesError(false)
            const data = await getMessages(conversationId)
            setMessages(
                data.sort(
                    (a: Message, b: Message) =>
                        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
                )
            )
        } catch (error) {
            console.error('Error loading messages:', error)
            setMessagesError(true)
        }
    }


    const loadConversationById = async (conversationId: string) => {
        setConversationLoading(true)
        setConversationError(false)
        try {
            const loaded = await getConversation(conversationId)
            let conv = loaded
            try {
                const parts: ConversationParticipant[] = await getConversationParticipants(conversationId)
                conv = { ...loaded, participants: parts }
            } catch (error) {
                console.warn('Conversation participants unavailable:', error)
            }
            setCurrentConversation(conv)
            await loadMessages(conversationId)
            try {
                await markMessagesAsRead(conversationId)
                setConversations(prev => prev.map(c => c.id === conversationId ? { ...c, unreadCount: 0 } : c))
            } catch (error) {
                console.warn('Unable to mark conversation as read:', error)
            }
            return conv
        } catch (error) {
            console.error('Error opening conversation:', error)
            setConversationError(true)
            throw error
        } finally {
            setConversationLoading(false)
        }
    }

    const selectConversation = async (conversation: Conversation) => {
        // Assicura che i partecipanti siano caricati
        let conv = conversation
        if (!conv.participants) {
            try {
                const parts: ConversationParticipant[] = await getConversationParticipants(conv.id)
                conv = { ...conv, participants: parts }
            } catch {
                // procedi senza partecipanti
            }
        }

        await loadConversationById(conv.id)
    }

    const sendNewMessage = async (conversationId: string, payload: SendMessagePayload) => {
        try {
            const request = {
                senderId: auth!.user!.id,
                content: payload.content,
                messageType: payload.type,
            }
            const newMessage = await sendMessage(conversationId, request)
            setMessages(prev => [...prev, newMessage])
            await loadConversations()
            return newMessage
        } catch (error) {
            console.error('Error sending message:', error)
            throw error
        }
    }

    return {
        conversations,
        currentConversation,
        messages,
        loading,
        conversationsError,
        conversationLoading,
        conversationError,
        messagesError,
        loadConversationById,
        refreshMessages: loadMessages,
        selectConversation,
        // Firma unificata: accetta sia conversationId esplicito sia usa currentConversation
        sendNewMessage: (payload: SendMessagePayload, conversationId?: string) =>
            sendNewMessage(conversationId ?? currentConversation?.id ?? '', payload),
        refreshConversations: loadConversations,
    }
}
