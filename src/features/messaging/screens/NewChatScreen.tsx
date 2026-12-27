import React, { useState, useContext } from 'react'
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import { searchUsers, createConversation } from '../api/messaging.api'
import { MainStackParamList } from '@/app/navigation/types'
import { AppTextField } from '@/shared/components/AppTextField'
import { ScreenHeader } from '@/shared/components/ScreenHeader'
import { EmptyState } from '@/shared/components/EmptyState'
import { ErrorMessage } from '@/shared/components/ErrorMessage'

type NavigationProp = NativeStackNavigationProp<MainStackParamList>

type SearchUser = {
  id: string
  username: string
  displayName: string
  avatar?: string
}

export default function NewChatScreen() {
  const navigation = useNavigation<NavigationProp>()
  const auth = useContext(AuthContext)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchUser[]>([])
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState<string | null>(null) // userId in creazione
  const [searchError, setSearchError] = useState(false)
  const [createError, setCreateError] = useState(false)

  const handleSearch = async (text: string) => {
    setQuery(text)
    if (text.trim().length < 2) {
      setResults([])
      return
    }
    setLoading(true)
    setSearchError(false)
    try {
      const users = await searchUsers(text.trim())
      // Escludi l'utente corrente dai risultati
      setResults(users.filter((u: SearchUser) => u.id !== auth?.user?.id))
    } catch (e) {
      console.error('Ricerca utenti fallita:', e)
      setSearchError(true)
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  const handleStartChat = async (user: SearchUser) => {
    if (!auth?.user?.id) return
    setCreating(user.id)
    setCreateError(false)
    try {
      const conversation = await createConversation({
        title: user.displayName || user.username,
        participantIds: [auth.user.id, user.id],
      })
      // Vai alla chat appena creata
      navigation.replace('ChatScreen', { conversationId: conversation.id })
    } catch (e) {
      console.error('Creazione conversazione fallita:', e)
      setCreateError(true)
    } finally {
      setCreating(null)
    }
  }

  const renderUser = ({ item }: { item: SearchUser }) => {
    const isCreating = creating === item.id
    return (
      <TouchableOpacity
        style={styles.userItem}
        onPress={() => handleStartChat(item)}
        disabled={isCreating}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Avvia conversazione con ${item.displayName || item.username}`}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(item.displayName || item.username)?.[0]?.toUpperCase() || '?'}
          </Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.displayName}>{item.displayName || item.username}</Text>
          {item.displayName ? (
            <Text style={styles.username}>@{item.username}</Text>
          ) : null}
        </View>
        {isCreating ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Text style={styles.arrow}>›</Text>
        )}
      </TouchableOpacity>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.pageHeader}>
        <ScreenHeader title="Nuova conversazione" subtitle="Cerca un atleta, allenatore o professionista per iniziare una chat." />
      </View>
      {createError && <Text style={styles.createError} accessibilityRole="alert">Non è stato possibile creare la conversazione. Seleziona nuovamente l'utente per riprovare.</Text>}
      <View style={styles.searchContainer}>
        <AppTextField
          containerStyle={styles.searchField}
          placeholder="Cerca per nome o username..."
          value={query}
          onChangeText={handleSearch}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      {loading && (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}

      {!loading && searchError && <ErrorMessage message="Ricerca non disponibile." onRetry={() => { void handleSearch(query) }} />}
      {!loading && !searchError && query.length >= 2 && results.length === 0 && (
        <EmptyState variant="card" icon="🔎" title="Nessun utente trovato" description="Prova con un altro nome o username." />
      )}

      {!loading && query.length < 2 && (
        <EmptyState variant="inline" icon="💬" description="Digita almeno 2 caratteri per cercare." />
      )}

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={renderUser}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  pageHeader: { paddingHorizontal: 16, paddingTop: 16 },
  searchContainer: { paddingHorizontal: 16, paddingBottom: 8 },
  searchField: { marginBottom: 0 },
  createError: { color: colors.error, fontSize: 13, paddingHorizontal: 16, paddingBottom: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 40 },
  list: { paddingHorizontal: 16 },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardElevated,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { color: colors.textPrimary, fontSize: 18, fontWeight: 'bold' },
  userInfo: { flex: 1 },
  displayName: { color: colors.textPrimary, fontSize: 16, fontWeight: '600' },
  username: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  arrow: { color: colors.primary, fontSize: 22, fontWeight: 'bold' },
})
