import React, {useState, useEffect, useContext} from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native'
import { getPublicTrainerProfile, getPublicTrainerPrograms, getMyTrainingProgramInterestRequests, requestTrainingProgramInterest, searchTrainers, PublicTrainerProfile, TrainingProgram, TrainingProgramInterestStatus } from '@/features/trainer/api/trainer.api'
import { followPlayer, unfollowPlayer, checkFollowStatus } from '@/features/trainerFollow/api/trainerFollow.api'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { UserRole } from '@/features/auth/types/auth.types'
import { colors } from '@/shared/theme/colors'
import { getScoutPlayerProfile, searchPlayers, ScoutPublicPlayer } from '../api/scouting.api'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { AppTextField } from '@/shared/components/AppTextField'
import { AppButton } from '@/shared/components/AppButton'
import { ScreenHeader } from '@/shared/components/ScreenHeader'

export default function ScoutingScreen() {
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [results, setResults] = useState<any[]>([])
  const [selectedAthlete, setSelectedAthlete] = useState<(ScoutPublicPlayer & { publicProfile: boolean }) | null>(null)
  const [selectedTrainer, setSelectedTrainer] = useState<PublicTrainerProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [searchType, setSearchType] = useState<'athletes' | 'trainers'>('athletes')
  const { showError, showSuccess } = useGlobalAlert()
  const auth = useContext(AuthContext)
  const isTrainer = auth?.activeRole === UserRole.TRAINER && !!auth?.user?.id
  const [selectedPlayerFollowed, setSelectedPlayerFollowed] = useState(false)
  const [followPending, setFollowPending] = useState(false)
  const isPlayer = auth?.activeRole === UserRole.PLAYER && !!auth?.user?.id
  const [trainerPrograms, setTrainerPrograms] = useState<TrainingProgram[]>([])
  const [trainerProgramsLoading, setTrainerProgramsLoading] = useState(false)
  const [trainerProgramsError, setTrainerProgramsError] = useState(false)
  const [programInterestById, setProgramInterestById] = useState<Record<string, TrainingProgramInterestStatus>>({})
  const [interestPendingProgramId, setInterestPendingProgramId] = useState<string | null>(null)

  useEffect(() => {
    loadInitialData()
  }, [])

  const loadInitialData = async () => {
    try {
      setLoading(true)
      setLoadError(false)
      const publicPlayers = await searchPlayers({ limit: 30 })
      setResults(publicPlayers)
      setSelectedAthlete(null)
      setSelectedTrainer(null)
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
        const trainerResults = await searchTrainers({ query: searchQuery.trim() || undefined })
        setResults(trainerResults)
        setSelectedTrainer(null)
      } else {
        const athleteResults = await searchPlayers({ query: searchQuery.trim() || undefined, limit: 50 })
        setResults(athleteResults)
        setSelectedAthlete(null)
        setSelectedTrainer(null)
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
      setSelectedPlayerFollowed(false)
      if (isTrainer) {
        try {
          setSelectedPlayerFollowed((await checkFollowStatus(auth?.user?.id ?? '', playerId)).isFollowing)
        } catch {
          // Profile remains readable if the optional follow-status lookup fails.
        }
      }
    } catch (error) {
      showError('Profilo non disponibile', 'Il profilo potrebbe non essere più pubblico.')
    } finally {
      setProfileLoading(false)
    }
  }

  const togglePlayerFollow = async () => {
    if (!selectedAthlete || !isTrainer || !auth?.user?.id || followPending) return
    setFollowPending(true)
    try {
      if (selectedPlayerFollowed) {
        await unfollowPlayer(auth.user.id, selectedAthlete.playerId)
        setSelectedPlayerFollowed(false)
      } else {
        await followPlayer({ trainerId: auth.user.id, playerId: selectedAthlete.playerId })
        setSelectedPlayerFollowed(true)
      }
    } catch {
      showError('Operazione non riuscita', 'Non è stato possibile aggiornare il follow. Verifica che il profilo atleta sia ancora pubblico e riprova.')
    } finally {
      setFollowPending(false)
    }
  }

  const openPublicCv = async (url: string) => {
    if (!/^https?:\/\//i.test(url)) {
      showError('Link non valido', 'Il collegamento al CV pubblico non è valido.')
      return
    }
    try {
      await Linking.openURL(url)
    } catch (error) {
      showError('CV non disponibile', 'Impossibile aprire il CV condiviso.')
    }
  }

  const openTrainerProfile = async (trainerId: string) => {
    setProfileLoading(true)
    setTrainerPrograms([])
    setTrainerProgramsError(false)
    setProgramInterestById({})
    try {
      const profile = await getPublicTrainerProfile(trainerId)
      setSelectedTrainer(profile)
      setTrainerProgramsLoading(true)
      const programsPromise = getPublicTrainerPrograms(trainerId)
      const requestsPromise = isPlayer
        ? getMyTrainingProgramInterestRequests()
        : Promise.resolve([])
      const [programsResult, requestsResult] = await Promise.allSettled([programsPromise, requestsPromise])
      if (programsResult.status === 'fulfilled') {
        setTrainerPrograms(programsResult.value || [])
      } else {
        setTrainerProgramsError(true)
      }
      if (requestsResult.status === 'fulfilled') {
        const statuses: Record<string, TrainingProgramInterestStatus> = {}
        requestsResult.value
          .filter(request => request.trainerId === trainerId)
          .forEach(request => { statuses[request.programId] = request.status })
        setProgramInterestById(statuses)
      }
    } catch (error) {
      showError('Profilo non disponibile', 'Il trainer potrebbe aver disattivato la visibilità pubblica.')
      setSelectedTrainer(null)
    } finally {
      setTrainerProgramsLoading(false)
      setProfileLoading(false)
    }
  }

  const sendProgramInterest = async (program: TrainingProgram) => {
    if (!isPlayer || interestPendingProgramId) return
    setInterestPendingProgramId(program.id)
    try {
      const request = await requestTrainingProgramInterest(program.id)
      setProgramInterestById(current => ({ ...current, [program.id]: request.status }))
      showSuccess('Richiesta inviata', 'Il Trainer riceverà la tua richiesta. Non è ancora un’assegnazione né autorizza l’accesso ai dati privati.')
    } catch (error: any) {
      showError('Richiesta non riuscita', error?.message || 'Non è stato possibile inviare la richiesta.')
    } finally {
      setInterestPendingProgramId(null)
    }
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

  const renderTrainerCard = (trainer: PublicTrainerProfile) => (
    <View key={trainer.id} style={styles.trainerCard}>
      <View style={styles.trainerHeader}>
        <View style={styles.trainerInfo}>
          <Text style={styles.trainerName}>{trainer.displayName || 'Trainer'}</Text>
          <Text style={styles.trainerDetails}>Profilo pubblico</Text>
        </View>
        {!!trainer.headline?.trim() && (
          <Text style={styles.trainerDetails}>{trainer.headline.trim()}</Text>
        )}
      </View>
      
      {!!trainer.bio?.trim() && <Text style={styles.trainerDetails} numberOfLines={3}>{trainer.bio.trim()}</Text>}
      <Text style={styles.trainerDetails}>Sono mostrate solo le informazioni che il trainer ha scelto di rendere pubbliche.</Text>
      <TouchableOpacity
        style={styles.profileButton}
        onPress={() => void openTrainerProfile(trainer.id)}
        accessibilityRole="button"
        accessibilityLabel={`Apri il profilo pubblico di ${trainer.displayName || 'trainer'}`}
      >
        <Text style={styles.profileButtonText}>Visualizza profilo pubblico</Text>
      </TouchableOpacity>
    </View>
  )

  return (
    <View style={styles.container}>
      <ScrollView>
        <View style={styles.header}>
          <ScreenHeader title="Scouting" subtitle="Esplora i profili pubblici di atleti e allenatori." />
          <View style={styles.searchTypeToggle}>
            <TouchableOpacity
              accessibilityRole="tab"
              accessibilityState={{ selected: searchType === 'athletes' }}
              accessibilityLabel="Atleti, consulta profili pubblici"
              style={[
                styles.typeButton,
                searchType === 'athletes' && styles.typeButtonActive
              ]}
              onPress={() => { setSearchType('athletes'); setSelectedAthlete(null); setSelectedTrainer(null); void loadInitialData() }}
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
              onPress={() => { setSearchType('trainers'); setSelectedAthlete(null); setSelectedTrainer(null); setSearchQuery(''); setLoading(true); setLoadError(false); void searchTrainers().then(setResults).catch(() => setLoadError(true)).finally(() => setLoading(false)) }}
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
          <AppTextField
            containerStyle={styles.searchField}
            placeholder={searchType === 'athletes' ? 'Cerca tra i profili atleta pubblici...' : 'Cerca tra i trainer pubblici...'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessibilityLabel={searchType === 'athletes' ? 'Cerca tra i profili atleta pubblici' : 'Cerca tra i trainer pubblici'}
            autoCapitalize="none"
            autoCorrect={false}
          />
          
          <View style={styles.searchActions}>
              <AppButton label="Cerca" onPress={handleSearch} fullWidth={false} style={{ marginBottom: 0 }} accessibilityLabel="Avvia ricerca" />
          </View>
        </View>



        <View style={styles.resultsSection}>
          <Text style={styles.resultsTitle} accessibilityRole="header">
            Risultati ({results.length})
          </Text>
          {searchType === 'athletes' ? <Text style={styles.filterLabel}>Sono mostrati solo gli atleti che hanno scelto di rendere pubblico il proprio profilo.</Text> : null}
          {profileLoading ? <ActivityIndicator size="small" color="#F97316" /> : null}
          {selectedTrainer ? (
            <View style={styles.publicProfileCard} accessibilityRole="summary">
              <Text style={styles.publicProfileTitle}>{selectedTrainer.displayName || 'Profilo Trainer'}</Text>
              {!!selectedTrainer.bio?.trim() && <Text style={styles.athleteDetails}>{selectedTrainer.bio.trim()}</Text>}
              {!!selectedTrainer.headline?.trim() && <Text style={styles.athleteDetails}>{selectedTrainer.headline.trim()}</Text>}
              {selectedTrainer.experienceYears != null ? <Text style={styles.athleteDetails}>Esperienza: {selectedTrainer.experienceYears} {selectedTrainer.experienceYears === 1 ? 'anno' : 'anni'}</Text> : null}
              <Text style={styles.publicProfileNote}>Scheda limitata ai dati pubblicati dal trainer.</Text>
              <Text style={styles.publicProfileTitle}>Programmi pubblici</Text>
              {trainerProgramsLoading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
              {trainerProgramsError ? (
                <View style={styles.programInterestCard}>
                  <Text style={styles.athleteDetails}>Non è stato possibile caricare i programmi pubblici.</Text>
                  <TouchableOpacity onPress={() => void openTrainerProfile(selectedTrainer.id)} accessibilityRole="button" accessibilityLabel="Riprova a caricare i programmi pubblici">
                    <Text style={styles.profileButtonText}>Riprova</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              {!trainerProgramsLoading && !trainerProgramsError && trainerPrograms.length === 0 ? (
                <Text style={styles.athleteDetails}>Questo Trainer non ha ancora pubblicato programmi.</Text>
              ) : null}
              {trainerPrograms.map(program => {
                const requestStatus = programInterestById[program.id]
                const requestLabel = requestStatus === 'PENDING' ? 'Richiesta inviata'
                  : requestStatus === 'ACCEPTED' ? 'Richiesta accettata'
                  : requestStatus === 'DECLINED' ? 'Richiedi di nuovo'
                  : requestStatus === 'WITHDRAWN' ? 'Invia richiesta'
                  : 'Richiedi informazioni'
                return (
                  <View key={program.id} style={styles.programInterestCard}>
                    <Text style={styles.programInterestTitle}>{program.title}</Text>
                    {!!program.description && <Text style={styles.athleteDetails}>{program.description}</Text>}
                    <Text style={styles.athleteDetails}>
                      {[program.difficulty, program.estimatedDurationMinutes ? `${program.estimatedDurationMinutes} min` : null, ...(program.tags || [])].filter(Boolean).join(' · ') || 'Dettagli non specificati'}
                    </Text>
                    {isPlayer ? (
                      <TouchableOpacity
                        style={styles.profileButton}
                        onPress={() => void sendProgramInterest(program)}
                        disabled={interestPendingProgramId === program.id || requestStatus === 'PENDING' || requestStatus === 'ACCEPTED'}
                        accessibilityRole="button"
                        accessibilityLabel={requestLabel + ' per ' + program.title}
                        accessibilityState={{ disabled: interestPendingProgramId === program.id || requestStatus === 'PENDING' || requestStatus === 'ACCEPTED' }}
                      >
                        <Text style={styles.profileButtonText}>
                          {interestPendingProgramId === program.id ? 'Invio…' : requestLabel}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {requestStatus === 'ACCEPTED' ? <Text style={styles.publicProfileNote}>Il Trainer ha accettato il tuo interesse. Per un programma assegnato e l’accesso ai dati serve comunque un incarico attivo e il consenso previsto.</Text> : null}
                  </View>
                )
              })}
              <TouchableOpacity onPress={() => setSelectedTrainer(null)} accessibilityRole="button" accessibilityLabel="Chiudi profilo trainer"><Text style={styles.profileButtonText}>Chiudi scheda</Text></TouchableOpacity>
            </View>
          ) : null}
          {selectedAthlete ? (
            <View style={styles.publicProfileCard} accessibilityRole="summary">
              <Text style={styles.publicProfileTitle}>{selectedAthlete.displayName || 'Profilo atleta'}</Text>
              {!!selectedAthlete.bio?.trim() && <Text style={styles.athleteDetails}>{selectedAthlete.bio.trim()}</Text>}
              <Text style={styles.athleteDetails}>{[selectedAthlete.position, selectedAthlete.level].filter(Boolean).join(' • ')}</Text>
              <Text style={styles.publicProfileNote}>Questa scheda contiene esclusivamente informazioni rese pubbliche dall’atleta.</Text>
              {isTrainer ? (
                <TouchableOpacity
                  onPress={() => void togglePlayerFollow()}
                  disabled={followPending}
                  accessibilityRole="button"
                  accessibilityLabel={selectedPlayerFollowed ? 'Smetti di seguire questo atleta' : 'Segui questo atleta'}
                  accessibilityState={{ disabled: followPending }}
                >
                  <Text style={styles.profileButtonText}>
                    {followPending ? 'Aggiornamento…' : selectedPlayerFollowed ? 'Smetti di seguire' : 'Segui atleta'}
                  </Text>
                </TouchableOpacity>
              ) : null}

              {selectedAthlete.publicCvUrl ? (
                <TouchableOpacity onPress={() => void openPublicCv(selectedAthlete.publicCvUrl!)} accessibilityRole="link" accessibilityLabel="Apri il CV sportivo condiviso">
                  <Text style={styles.profileButtonText}>Apri CV sportivo condiviso</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={() => setSelectedAthlete(null)} accessibilityRole="button" accessibilityLabel="Chiudi profilo pubblico"><Text style={styles.profileButtonText}>Chiudi scheda</Text></TouchableOpacity>
            </View>
          ) : null}
          
          {loadError && !loading ? <View style={styles.emptyState} accessibilityRole="alert"><Text style={styles.emptyText}>Caricamento o ricerca non riusciti.</Text><TouchableOpacity onPress={() => { void handleSearch() }} accessibilityRole="button" accessibilityLabel="Riprova a caricare i risultati"><Text style={styles.actionButtonText}>Riprova</Text></TouchableOpacity></View> : null}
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
    backgroundColor: colors.cardElevated,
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
    backgroundColor: colors.primary,
  },
  typeButtonText: {
    color: colors.textSecondary,
    fontWeight: '600',
  },
  typeButtonTextActive: {
    color: 'white',
  },
  searchField: { marginBottom: 0 },
  searchSection: {
    marginBottom: 24,
  },
  searchActions: {
    flexDirection: 'row',
    gap: 8,
  },
  filterButton: {
    flex: 1,
    backgroundColor: colors.cardBorder,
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
    backgroundColor: colors.primary,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  searchButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  filtersSection: {
    backgroundColor: colors.cardElevated,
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
    color: colors.textSecondary,
    fontSize: 14,
  },
  filterInput: {
    flex: 1,
    backgroundColor: colors.cardBorder,
    color: 'white',
    padding: 8,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  filterActions: {
    alignItems: 'flex-end',
  },
  clearButton: {
    backgroundColor: colors.textMuted,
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
  publicProfileCard: { backgroundColor: colors.card, borderColor: colors.primary, borderWidth: 1, padding: 16, borderRadius: 12, marginBottom: 16, gap: 8 },
  publicProfileTitle: { color: 'white', fontSize: 18, fontWeight: '700' },
  programInterestCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 10, padding: 12, marginTop: 10 },
  programInterestTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700', marginBottom: 5 },
  publicProfileNote: { color: colors.textSecondary, fontSize: 12 },
  profileButton: { marginTop: 10, paddingVertical: 10, alignItems: 'flex-start' },
  profileButtonText: { color: colors.primary, fontWeight: '700' },
  athleteCard: {
    backgroundColor: colors.cardElevated,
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
    color: colors.textSecondary,
    fontSize: 14,
  },
  athleteStats: {
    alignItems: 'flex-end',
  },
  rankText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: 'bold',
  },
  ratingText: {
    color: colors.warning,
    fontSize: 14,
  },
  athleteActions: {
    flexDirection: 'row',
    gap: 8,
  },
  trainerCard: {
    backgroundColor: colors.cardElevated,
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
    color: colors.textSecondary,
    fontSize: 14,
    marginBottom: 8,
  },
  specializations: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  specializationTag: {
    backgroundColor: colors.cardBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  specializationText: {
    color: 'white',
    fontSize: 12,
  },
  verifiedBadge: {
    backgroundColor: colors.success,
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
    backgroundColor: colors.primary,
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
    backgroundColor: colors.cardBorder,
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
    color: colors.textMuted,
    fontSize: 16,
  },
})