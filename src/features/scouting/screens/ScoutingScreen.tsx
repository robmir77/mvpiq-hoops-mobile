import React, {useState, useEffect} from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native'
import { searchTrainers, TrainerProfile, TrainerSpecialization, SPECIALIZATION_LABELS } from '@/features/trainer/api/trainer.api'
import { getScoutPlayerProfile, searchPlayers, ScoutPublicPlayer } from '../api/scouting.api'
import { useCustomAlert, CustomAlert } from '@/shared/components/CustomAlert'

type SearchFilters = { position: string }

export default function ScoutingScreen() {
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filters, setFilters] = useState<SearchFilters>({ position: '' })
  const [results, setResults] = useState<any[]>([])
  const [selectedAthlete, setSelectedAthlete] = useState<(ScoutPublicPlayer & { publicProfile: boolean }) | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [searchType, setSearchType] = useState<'athletes' | 'trainers'>('athletes')
  const { alert, showError } = useCustomAlert()

  useEffect(() => {
    loadInitialData()
  }, [])

  const loadInitialData = async () => {
    // Load top ranked athletes as default
    try {
      setLoading(true)
      setLoadError(false)
      const rankingData = await getGlobalRanking()
      setResults(rankingData.slice(0, 20))
    } catch (error) {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async () => {
    setLoading(true)
    setLoadError(false)
    try {
      if (searchType === 'trainers') {
        const trainerFilters = {
          specialization: (filters.position as TrainerSpecialization) || undefined,
        }
        const trainerResults = await searchTrainers(trainerFilters)
        const normalizedQuery = searchQuery.trim().toLocaleLowerCase()
        setResults(normalizedQuery
          ? trainerResults.filter(trainer =>
              trainer.bio?.toLocaleLowerCase().includes(normalizedQuery) ||
              trainer.specializations?.some(spec => SPECIALIZATION_LABELS[spec]?.toLocaleLowerCase().includes(normalizedQuery))
            )
          : trainerResults)
      } else {
        const athleteResults = await searchPlayers({ query: searchQuery.trim() || undefined, limit: 50 })
        setResults(athleteResults)
        setSelectedAthlete(null)
      }
    } catch (error) {
      setLoadError(true)
      showError('Errore', 'Impossibile eseguire la ricerca')
    } finally {
      setLoading(false)
    }
  }

  const openAthleteProfile = async (playerId: string) => {
    setProfileLoading(true)
    try {
      const profile = await getScoutPlayerProfile(playerId)
      setSelectedAthlete(profile)
    } catch (error) {
      showError('Profilo non disponibile', 'Il profilo potrebbe non essere più pubblico.')
    } finally {
      setProfileLoading(false)
    }
  }

  const hasActiveFilters = () => {
    return filters.position.trim() !== ''
  }

  const clearFilters = () => {
    setFilters({ position: '' })
  }

  const renderAthleteCard = (athlete: ScoutPublicPlayer) => (
    <View key={athlete.playerId} style={styles.athleteCard}>
      <View style={styles.athleteHeader}>
        <View style={styles.athleteInfo}>
          <Text style={styles.athleteName}>{athlete.displayName || 'Atleta'}</Text>
          <Text style={styles.athleteDetails}>
            {[athlete.position, athlete.level].filter(Boolean).join(' • ') || 'Profilo atleta pubblico'}
          </Text>
        </View>
        {athlete.verified ? <Text style={styles.verifiedText}>✓ Verificato</Text> : null}
      </View>
      {!!athlete.bio?.trim() && <Text style={styles.athleteDetails} numberOfLines={2}>{athlete.bio.trim()}</Text>}
      <TouchableOpacity
        style={styles.profileButton}
        onPress={() => void openAthleteProfile(athlete.playerId)}
        accessibilityRole="button"
        accessibilityLabel={`Apri il profilo pubblico di ${athlete.displayName || 'atleta'}`}
      >
        <Text style={styles.profileButtonText}>Visualizza profilo pubblico</Text>
      </TouchableOpacity>
    </View>
  )

  const renderTrainerCard = (trainer: TrainerProfile) => (
    <View key={trainer.id} style={styles.trainerCard}>
      <View style={styles.trainerHeader}>
        <View style={styles.trainerInfo}>
          <Text style={styles.trainerName}>Trainer MVPiQ</Text>
          <Text style={styles.trainerDetails}>
            {trainer.experience} anni exp • ⭐ {trainer.rating}
          </Text>
          <View style={styles.specializations}>
            {(trainer.specializations ?? []).slice(0, 3).map(spec => (
              <View key={spec} style={styles.specializationTag}>
                <Text style={styles.specializationText}>{SPECIALIZATION_LABELS[spec] || spec}</Text>
              </View>
            ))}
          </View>
        </View>
        {trainer.isVerified && (
          <View style={styles.verifiedBadge}>
            <Text style={styles.verifiedText}>✓</Text>
          </View>
        )}
      </View>
      
      {!!trainer.bio?.trim() && <Text style={styles.trainerDetails} numberOfLines={3}>{trainer.bio.trim()}</Text>}
      <Text style={styles.trainerDetails}>Scheda completa, programmi e contatto diretto non ancora disponibili.</Text>
    </View>
  )

  return (
    <View style={styles.container}>
      <ScrollView>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">Scouting</Text>
          <View style={styles.searchTypeToggle}>
            <TouchableOpacity
              accessibilityRole="tab"
              accessibilityState={{ selected: searchType === 'athletes' }}
              accessibilityLabel="Atleti, filtra il ranking"
              style={[
                styles.typeButton,
                searchType === 'athletes' && styles.typeButtonActive
              ]}
              onPress={() => { setSearchType('athletes'); setShowFilters(false); setFilters({ position: '' }); setSelectedAthlete(null); void loadInitialData() }}
            >
              <Text style={[
                styles.typeButtonText,
                searchType === 'athletes' && styles.typeButtonTextActive
              ]}>
                Atleti
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="tab"
              accessibilityState={{ selected: searchType === 'trainers' }}
              accessibilityLabel="Cerca trainer"
              style={[
                styles.typeButton,
                searchType === 'trainers' && styles.typeButtonActive
              ]}
              onPress={() => { setSearchType('trainers'); setShowFilters(false); setSelectedAthlete(null) }}
            >
              <Text style={[
                styles.typeButtonText,
                searchType === 'trainers' && styles.typeButtonTextActive
              ]}>
                Trainer
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.searchSection}>
          <TextInput
            style={styles.searchInput}
            placeholder={searchType === 'athletes' ? 'Cerca tra i profili atleta pubblici...' : 'Cerca per bio o specializzazione...'}
            placeholderTextColor="#6B7280"
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessibilityLabel={searchType === 'athletes' ? 'Cerca tra i profili atleta pubblici' : 'Cerca trainer per bio o specializzazione'}
          />
          
          <View style={styles.searchActions}>
            {searchType === 'trainers' ? <TouchableOpacity style={styles.filterButton} onPress={() => setShowFilters(!showFilters)} accessibilityRole="button" accessibilityLabel="Mostra o nascondi filtro specializzazione trainer" accessibilityState={{ expanded: showFilters }}>
              <Text style={styles.filterButtonText}>Filtri {hasActiveFilters() && '•'}</Text>
            </TouchableOpacity> : null}
            <TouchableOpacity style={styles.searchButton} onPress={handleSearch} accessibilityRole="button" accessibilityLabel="Avvia ricerca">
              <Text style={styles.searchButtonText}>Cerca</Text>
            </TouchableOpacity>
          </View>
        </View>

        {showFilters && searchType === 'trainers' && (
          <View style={styles.filtersSection}>
            <View style={styles.filterRow}>
              <TextInput
                style={styles.filterInput}
                placeholder="Specializzazione trainer"
                placeholderTextColor="#6B7280"
                value={filters.position}
                onChangeText={(text) => setFilters({ position: text })}
                accessibilityLabel="Filtra trainer per specializzazione"
              />
            </View>

            <View style={styles.filterActions}>
              <TouchableOpacity style={styles.clearButton} onPress={clearFilters}>
                <Text style={styles.clearButtonText}>Pulisci</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.resultsSection}>
          <Text style={styles.resultsTitle} accessibilityRole="header">
            Risultati ({results.length})
          </Text>
          {searchType === 'athletes' ? <Text style={styles.filterLabel}>Sono mostrati solo gli atleti che hanno scelto di rendere pubblico il proprio profilo.</Text> : null}
          {profileLoading ? <ActivityIndicator size="small" color="#F97316" /> : null}
          {selectedAthlete ? (
            <View style={styles.publicProfileCard} accessibilityRole="summary">
              <Text style={styles.publicProfileTitle}>{selectedAthlete.displayName || 'Profilo atleta'}</Text>
              {!!selectedAthlete.bio?.trim() && <Text style={styles.athleteDetails}>{selectedAthlete.bio.trim()}</Text>}
              <Text style={styles.athleteDetails}>{[selectedAthlete.position, selectedAthlete.level].filter(Boolean).join(' • ')}</Text>
              <Text style={styles.publicProfileNote}>Questa scheda contiene esclusivamente informazioni rese pubbliche dall’atleta.</Text>
              <TouchableOpacity onPress={() => setSelectedAthlete(null)} accessibilityRole="button" accessibilityLabel="Chiudi profilo pubblico"><Text style={styles.profileButtonText}>Chiudi scheda</Text></TouchableOpacity>
            </View>
          ) : null}
          
          {loadError && !loading ? <View style={styles.emptyState} accessibilityRole="alert"><Text style={styles.emptyText}>Caricamento o ricerca non riusciti.</Text><TouchableOpacity onPress={() => { void (searchQuery.trim() || hasActiveFilters() ? handleSearch() : loadInitialData()) }} accessibilityRole="button" accessibilityLabel="Riprova a caricare i risultati"><Text style={styles.actionButtonText}>Riprova</Text></TouchableOpacity></View> : null}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#F97316" />
            </View>
          ) : (
            <View style={styles.resultsList}>
              {results.map(item => 
                searchType === 'athletes' ? renderAthleteCard(item) : renderTrainerCard(item)
              )}
              
              {results.length === 0 && !loading && (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyText}>Nessun risultato trovato</Text>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>
      <CustomAlert {...alert} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F1A',
    padding: 20,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 16,
  },
  searchTypeToggle: {
    flexDirection: 'row',
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 4,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  typeButtonActive: {
    backgroundColor: '#F97316',
  },
  typeButtonText: {
    color: '#9CA3AF',
    fontWeight: '600',
  },
  typeButtonTextActive: {
    color: 'white',
  },
  searchSection: {
    marginBottom: 24,
  },
  searchInput: {
    backgroundColor: '#1F2937',
    color: 'white',
    padding: 16,
    borderRadius: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  searchActions: {
    flexDirection: 'row',
    gap: 8,
  },
  filterButton: {
    flex: 1,
    backgroundColor: '#374151',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  filterButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  searchButton: {
    flex: 1,
    backgroundColor: '#F97316',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  searchButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  filtersSection: {
    backgroundColor: '#1F2937',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  filterLabel: {
    color: '#9CA3AF',
    fontSize: 14,
  },
  filterInput: {
    flex: 1,
    backgroundColor: '#374151',
    color: 'white',
    padding: 8,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  filterActions: {
    alignItems: 'flex-end',
  },
  clearButton: {
    backgroundColor: '#6B7280',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  clearButtonText: {
    color: 'white',
    fontSize: 14,
  },
  resultsSection: {
    flex: 1,
  },
  resultsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  resultsList: {
    gap: 12,
  },
  publicProfileCard: { backgroundColor: '#121826', borderColor: '#F97316', borderWidth: 1, padding: 16, borderRadius: 12, marginBottom: 16, gap: 8 },
  publicProfileTitle: { color: 'white', fontSize: 18, fontWeight: '700' },
  publicProfileNote: { color: '#9CA3AF', fontSize: 12 },
  profileButton: { marginTop: 10, paddingVertical: 10, alignItems: 'flex-start' },
  profileButtonText: { color: '#FF8C00', fontWeight: '700' },
  athleteCard: {
    backgroundColor: '#1F2937',
    padding: 16,
    borderRadius: 12,
  },
  athleteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  athleteInfo: {
    flex: 1,
  },
  athleteName: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  athleteDetails: {
    color: '#9CA3AF',
    fontSize: 14,
  },
  athleteStats: {
    alignItems: 'flex-end',
  },
  rankText: {
    color: '#F97316',
    fontSize: 16,
    fontWeight: 'bold',
  },
  ratingText: {
    color: '#FCD34D',
    fontSize: 14,
  },
  athleteActions: {
    flexDirection: 'row',
    gap: 8,
  },
  trainerCard: {
    backgroundColor: '#1F2937',
    padding: 16,
    borderRadius: 12,
  },
  trainerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  trainerInfo: {
    flex: 1,
  },
  trainerName: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  trainerDetails: {
    color: '#9CA3AF',
    fontSize: 14,
    marginBottom: 8,
  },
  specializations: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  specializationTag: {
    backgroundColor: '#374151',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  specializationText: {
    color: 'white',
    fontSize: 12,
  },
  verifiedBadge: {
    backgroundColor: '#10B981',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: 'white',
    fontWeight: 'bold',
  },
  trainerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#F97316',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  actionButtonSecondary: {
    flex: 1,
    backgroundColor: '#374151',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionButtonTextSecondary: {
    color: 'white',
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: '#6B7280',
    fontSize: 16,
  },
})