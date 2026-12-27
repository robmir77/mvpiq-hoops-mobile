import React, { useState, useCallback } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native'
import { useBadges } from '../hooks/useBadges'
import { BadgeCard } from '../components/BadgeCard'
import { UserBadge } from '../types/badges.types'
import { colors } from '@/shared/theme/colors'
import { EmptyState } from '@/shared/components/EmptyState'

export default function BadgesScreen() {
  const { badges, loading, error, totalPoints, unlockedCount, refetch: loadBadges } = useBadges()
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all')
  const [refreshing, setRefreshing] = useState(false)

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await loadBadges()
    } finally {
      setRefreshing(false)
    }
  }, [loadBadges])

  if (loading && !refreshing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    )
  }

  if (error) {
    return (
      <View style={[styles.center, styles.errorState]}>
        <Text style={styles.emptyText}>Non è stato possibile caricare le medaglie.</Text>
        <TouchableOpacity style={styles.retryButton} onPress={onRefresh} accessibilityRole="button" accessibilityLabel="Riprova a caricare le medaglie">
          <Text style={styles.retryText}>Riprova</Text>
        </TouchableOpacity>
      </View>
    )
  }

  const filteredBadges = badges.filter(badge => {
    if (filter === 'unlocked') return badge.unlockedAt
    if (filter === 'locked') return !badge.unlockedAt
    return true
  })

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>Le Tue Medaglie</Text>
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{unlockedCount}</Text>
            <Text style={styles.statLabel}>Sbloccate</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{totalPoints}</Text>
            <Text style={styles.statLabel}>Punti</Text>
          </View>
        </View>
      </View>

      <View style={styles.filters}>
        {(['all', 'unlocked', 'locked'] as const).map((filterType) => (
          <TouchableOpacity
            key={filterType}
            accessibilityRole="radio"
            accessibilityLabel={filterType === 'all' ? 'Tutte le medaglie' : filterType === 'unlocked' ? 'Medaglie sbloccate' : 'Medaglie bloccate'}
            accessibilityState={{ selected: filter === filterType }}
            style={[
              styles.filterButton,
              filter === filterType && styles.filterButtonActive
            ]}
            onPress={() => setFilter(filterType)}
          >
            <Text style={[
              styles.filterText,
              filter === filterType && styles.filterTextActive
            ]}>
              {filterType === 'all' ? 'Tutte' : 
               filterType === 'unlocked' ? 'Sbloccate' : 'Da Sbloccare'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.badgesGrid}>
        {filteredBadges.map((badge) => (
          <BadgeCard
            key={badge.id}
            badge={badge}
            size="medium"
          />
        ))}
      </View>

      {filteredBadges.length === 0 && (
        <EmptyState
          variant="screen"
          icon="🏅"
          text={filter === 'locked' ? 'Nessuna medaglia da sbloccare' :
            filter === 'unlocked' ? 'Nessuna medaglia sbloccata' : 'Nessuna medaglia disponibile'}
        />
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 20,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  stats: {
    flexDirection: 'row',
    gap: 24,
  },
  stat: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.primary,
  },
  statLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  filters: {
    flexDirection: 'row',
    marginBottom: 24,
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.cardElevated,
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
  },
  filterText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  filterTextActive: {
    color: colors.textPrimary,
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  errorState: { paddingHorizontal: 24 },
  retryButton: { marginTop: 16, backgroundColor: colors.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 },
  retryText: { color: colors.textPrimary, fontWeight: '700' },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 16,
    textAlign: 'center',
  },
})
