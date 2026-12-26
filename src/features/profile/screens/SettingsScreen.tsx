import React, { useContext, useState } from 'react'
import {
    ActivityIndicator,
    Alert,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Linking,
    Platform,
} from 'react-native'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { UserRole } from '@/features/auth/types/auth.types'
import { colors } from '@/shared/theme/colors'
import { useCustomAlert, CustomAlert } from '@/shared/components/CustomAlert'
import { Shield, Bell, Moon, LogOut, Info } from 'lucide-react-native'
import FirebaseService from '@/features/notifications/services/FirebaseService'
import { registerDeviceToken } from '@/features/notifications/api/device-token.api'
import { DevicePlatform } from '@/features/notifications/types/notifications.types'
import AdminUserManagementSection from '@/features/users/screens/AdminUserManagementSection'
import * as Clipboard from 'expo-clipboard'
import {
    GuardianRelationship,
    getMyGuardianRelationships,
    getAthleteGuardianRelationships,
    getPendingGuardianRelationships,
    requestGuardianRelationship,
    acceptGuardianRelationship,
    verifyGuardianRelationship,
    rejectGuardianRelationship,
    revokeGuardianRelationship,
    getAthleteTrainingProgramInterestRequests,
    getTrainerDataAccessConsent,
    recordTrainerDataAccessConsent,
    TrainingProgramInterestRequest,
    TrainerDataAccessConsent,
} from '@/features/trainer/api/trainer.api'

type RelationshipMode = 'ATHLETE' | 'GUARDIAN'

const statusLabel = (relationship: GuardianRelationship) => relationship.status === 'VERIFIED'
    ? relationship.acceptedAt && relationship.acceptedBy && relationship.verifiedAt && relationship.verifiedBy && relationship.verificationReferencePresent
        ? 'Verificato'
        : 'Verifica storica incompleta · revoca e invia una nuova richiesta'
    : relationship.status === 'REJECTED'
        ? `Richiesta respinta: ${relationship.rejectionReason || 'contatta l’amministrazione'}`
        : relationship.status === 'PENDING'
            ? relationship.acceptedAt ? 'Accettata · verifica admin in attesa' : 'In attesa della conferma dell’altra persona'
            : 'Revocato'

export default function SettingsScreen() {
    const auth = useContext(AuthContext)
    const { alert, showWarning, showError, showSuccess } = useCustomAlert()
    const queryClient = useQueryClient()
    const user = auth?.user
    const isAdmin = !!user?.roles?.includes(UserRole.ADMIN)
    const [relationshipMode, setRelationshipMode] = useState<RelationshipMode>('ATHLETE')
    const [counterpartId, setCounterpartId] = useState('')
    const [relationshipType, setRelationshipType] = useState('PARENT')
    const [verificationReferences, setVerificationReferences] = useState<Record<string, string>>({})
    const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({})
    const [pushStatus, setPushStatus] = useState<'unknown' | 'enabled' | 'denied' | 'error'>('unknown')
    const [pushLoading, setPushLoading] = useState(false)

    const enablePushNotifications = async () => {
        setPushLoading(true)
        try {
            const token = await FirebaseService.getFCMToken()
            if (!token) {
                setPushStatus('denied')
                Alert.alert(
                    'Notifiche non abilitate',
                    'Per ricevere i promemoria MVPiQ, consenti le notifiche nelle impostazioni del dispositivo.',
                    [
                        { text: 'Annulla', style: 'cancel' },
                        { text: 'Apri impostazioni', onPress: () => { void Linking.openSettings() } },
                    ]
                )
                return
            }
            const platform = Platform.OS === 'ios' ? DevicePlatform.IOS : DevicePlatform.ANDROID
            await registerDeviceToken({ token, platform })
            setPushStatus('enabled')
            showSuccess('Notifiche attive', 'Questo dispositivo è registrato per ricevere i promemoria MVPiQ.')
        } catch (error: any) {
            setPushStatus('error')
            showError('Notifiche non configurate', error?.message || 'Non è stato possibile registrare questo dispositivo.')
        } finally {
            setPushLoading(false)
        }
    }

    const athleteRelationshipsQuery = useQuery({
        queryKey: ['guardian-relationships', 'athlete', user?.id],
        queryFn: () => getAthleteGuardianRelationships(user!.id),
        enabled: !!user?.id,
        retry: 1,
    })
    const guardianRelationshipsQuery = useQuery({
        queryKey: ['guardian-relationships', 'guardian', user?.id],
        queryFn: getMyGuardianRelationships,
        enabled: !!user?.id,
        retry: 1,
    })
    const pendingRelationshipsQuery = useQuery({
        queryKey: ['guardian-relationships', 'pending'],
        queryFn: getPendingGuardianRelationships,
        enabled: !!user?.id && isAdmin,
        retry: 1,
    })

    const verifiedGuardianRelationships = (guardianRelationshipsQuery.data || [])
        .filter(item => item.status === 'VERIFIED' && !!item.acceptedAt && !!item.acceptedBy
            && !!item.verifiedAt && !!item.verifiedBy && item.verificationReferencePresent === true)

    const guardianInterestQueries = useQueries({
        queries: verifiedGuardianRelationships.map(relationship => ({
            queryKey: ['guardian-program-interest', relationship.athleteId],
            queryFn: () => getAthleteTrainingProgramInterestRequests(relationship.athleteId),
            enabled: true,
            retry: 1,
        })),
    })

    const acceptedRequests = guardianInterestQueries.flatMap((query, index) => {
        const requests = (query.data || []) as TrainingProgramInterestRequest[]
        return requests
            .filter(request => request.status === 'ACCEPTED')
            .map(request => ({
                request,
                relationship: verifiedGuardianRelationships[index],
            }))
    })

    const uniqueConsentTargets = new Map<string, {
        athleteId: string
        trainerId: string
        relationshipId: string
        request: TrainingProgramInterestRequest
        athleteName?: string | null
        trainerName?: string | null
    }>()
    for (const item of acceptedRequests) {
        const key = `${item.request.athleteId}:${item.request.trainerId}`
        if (!uniqueConsentTargets.has(key)) uniqueConsentTargets.set(key, {
            athleteId: item.request.athleteId,
            trainerId: item.request.trainerId,
            relationshipId: item.relationship.id,
            request: item.request,
            athleteName: item.request.athleteDisplayName,
            trainerName: item.request.trainerDisplayName,
        })
    }
    const consentTargets = Array.from(uniqueConsentTargets.values())

    const consentQueries = useQueries({
        queries: consentTargets.map(target => ({
            queryKey: ['guardian-trainer-consent', target.athleteId, target.trainerId],
            queryFn: () => getTrainerDataAccessConsent(target.athleteId, target.trainerId),
            retry: 1,
        })),
    })

    const refreshGuardianData = async () => {
        await Promise.all([
            athleteRelationshipsQuery.refetch(),
            guardianRelationshipsQuery.refetch(),
            isAdmin ? pendingRelationshipsQuery.refetch() : Promise.resolve(),
            queryClient.invalidateQueries({ queryKey: ['guardian-program-interest'] }),
            queryClient.invalidateQueries({ queryKey: ['guardian-trainer-consent'] }),
        ])
    }

    const requestMutation = useMutation({
        mutationFn: async () => {
            if (!user?.id) throw new Error('Sessione non disponibile')
            const otherId = counterpartId.trim()
            if (!otherId) throw new Error('Inserisci l’ID account dell’altra persona')
            const athleteId = relationshipMode === 'ATHLETE' ? user.id : otherId
            const guardianId = relationshipMode === 'ATHLETE' ? otherId : null
            return requestGuardianRelationship(athleteId, guardianId, relationshipType)
        },
        onSuccess: async () => {
            setCounterpartId('')
            await refreshGuardianData()
            showSuccess('Richiesta inviata', 'La relazione di tutela resta in attesa della verifica amministrativa. Fino alla verifica non può essere usata per concedere consensi.')
        },
        onError: (error: any) => showError('Richiesta non inviata', error?.message || 'Impossibile creare la richiesta di tutela.'),
    })

    const acceptMutation = useMutation({
        mutationFn: acceptGuardianRelationship,
        onSuccess: async () => {
            await refreshGuardianData()
            showSuccess('Collegamento confermato', 'Entrambe le persone hanno confermato la relazione. Ora è in attesa della verifica amministrativa.')
        },
        onError: (error: any) => showError('Conferma non riuscita', error?.message || 'Impossibile confermare la relazione.'),
    })

    const verifyMutation = useMutation({
        mutationFn: ({ relationshipId, reference }: { relationshipId: string; reference: string }) =>
            verifyGuardianRelationship(relationshipId, reference),
        onSuccess: async (_result, variables) => {
            setVerificationReferences(current => ({ ...current, [variables.relationshipId]: '' }))
            await refreshGuardianData()
            showSuccess('Relazione verificata', 'La relazione è stata verificata. Per i consensi dei minori resta necessario indicare il Trainer e la richiesta di interesse accettata.')
        },
        onError: (error: any) => showError('Verifica non riuscita', error?.message || 'Impossibile verificare la relazione.'),
    })

    const rejectMutation = useMutation({
        mutationFn: ({ relationshipId, reason }: { relationshipId: string; reason: string }) =>
            rejectGuardianRelationship(relationshipId, reason),
        onSuccess: async (_result, variables) => {
            setRejectionReasons(current => ({ ...current, [variables.relationshipId]: '' }))
            await refreshGuardianData()
            showSuccess('Richiesta respinta', 'La decisione e la motivazione sono state registrate e comunicate alle due persone.')
        },
        onError: (error: any) => showError('Rifiuto non riuscito', error?.message || 'Impossibile respingere la richiesta.'),
    })

    const revokeMutation = useMutation({
        mutationFn: revokeGuardianRelationship,
        onSuccess: async () => {
            await refreshGuardianData()
            showSuccess('Relazione revocata', 'La revoca termina anche i consensi Trainer concessi tramite questa relazione e gli incarichi collegati.')
        },
        onError: (error: any) => showError('Revoca non riuscita', error?.message || 'Impossibile revocare la relazione.'),
    })

    const consentMutation = useMutation({
        mutationFn: (input: {
            athleteId: string
            trainerId: string
            relationshipId: string
            requestId: string
            status: 'GRANTED' | 'REVOKED'
        }) => recordTrainerDataAccessConsent(
            input.athleteId,
            input.trainerId,
            input.status,
            `training-program-interest:${input.requestId}`,
            input.relationshipId
        ),
        onSuccess: async (_result, variables) => {
            await queryClient.invalidateQueries({
                queryKey: ['guardian-trainer-consent', variables.athleteId, variables.trainerId],
            })
            showSuccess(
                variables.status === 'GRANTED' ? 'Consenso registrato' : 'Consenso revocato',
                variables.status === 'GRANTED'
                    ? 'Hai autorizzato questo Trainer per l’atleta indicato. L’incarico viene attivato; il programma dovrà essere assegnato separatamente.'
                    : 'Il consenso è stato revocato e l’incarico Trainer-atleta è terminato.'
            )
        },
        onError: (error: any) => showError('Consenso non aggiornato', error?.message || 'Non è stato possibile registrare la scelta.'),
    })

    const confirmRevoke = (relationship: GuardianRelationship) => {
        Alert.alert(
            'Revocare la relazione di tutela?',
            'La revoca annullerà i consensi Trainer concessi tramite questa relazione e terminerà gli incarichi collegati.',
            [
                { text: 'Annulla', style: 'cancel' },
                { text: 'Revoca', style: 'destructive', onPress: () => revokeMutation.mutate(relationship.id) },
            ]
        )
    }

    const confirmConsent = (target: typeof consentTargets[number], granted: boolean) => {
        Alert.alert(
            granted ? 'Autorizzare il Trainer?' : 'Revocare il consenso?',
            granted
                ? 'Autorizzi questo Trainer ad accedere ai dati privati previsti dal consenso per l’atleta indicato. La conferma attiverà l’incarico; non assegnerà automaticamente il programma.'
                : 'La revoca blocca l’accesso del Trainer ai dati privati coperti dal consenso e termina l’incarico Trainer-atleta.',
            [
                { text: 'Annulla', style: 'cancel' },
                {
                    text: granted ? 'Autorizza' : 'Revoca',
                    style: granted ? 'default' : 'destructive',
                    onPress: () => consentMutation.mutate({
                        athleteId: target.athleteId,
                        trainerId: target.trainerId,
                        relationshipId: target.relationshipId,
                        requestId: target.request.id,
                        status: granted ? 'GRANTED' : 'REVOKED',
                    }),
                },
            ]
        )
    }

    const handleLogout = () => {
        showWarning(
            'Disconnessione',
            'Sei sicuro di voler effettuare il logout?',
            () => { auth?.logout() }
        )
    }

    return (
        <View style={styles.container}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={
                    athleteRelationshipsQuery.isFetching || guardianRelationshipsQuery.isFetching ||
                    pendingRelationshipsQuery.isFetching || requestMutation.isPending || acceptMutation.isPending ||
                    verifyMutation.isPending || rejectMutation.isPending || revokeMutation.isPending || consentMutation.isPending
                } onRefresh={() => { void refreshGuardianData() }} />}
            >
                <View style={styles.header}>
                    <Text style={styles.title} accessibilityRole="header">Impostazioni</Text>
                    <Text style={styles.subtitle}>Gestisci il tuo account, le preferenze e le relazioni di tutela</Text>
                </View>

                <View style={styles.accountCard}>
                    <View style={styles.avatarCircle}>
                        <Text style={styles.avatarText}>{(user?.displayName || user?.username || 'U').charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={styles.accountInfo}>
                        <Text style={styles.userName}>{user?.displayName || user?.username}</Text>
                        <Text style={styles.userEmail}>{user?.email}</Text>
                        <Text selectable style={styles.accountId}>ID account: {user?.id || 'non disponibile'}</Text>
                        {!!user?.id && (
                            <TouchableOpacity onPress={async () => {
                                try {
                                    await Clipboard.setStringAsync(user.id)
                                    showSuccess('ID copiato', 'Puoi condividerlo con il genitore, tutore o atleta per inviare la richiesta di collegamento.')
                                } catch {
                                    showError('Copia non riuscita', 'Non è stato possibile copiare l’ID account.')
                                }
                            }} accessibilityRole="button" accessibilityLabel="Copia ID account">
                                <Text style={styles.actionLink}>Copia ID account</Text>
                            </TouchableOpacity>
                        )}
                        {user?.roles && (
                            <View style={styles.rolesContainer}>
                                {user.roles.map(role => (
                                    <View key={role} style={styles.roleBadge}><Text style={styles.roleText}>{role}</Text></View>
                                ))}
                            </View>
                        )}
                    </View>
                </View>

                <Text style={styles.sectionHeader}>Tutela e consensi atleta</Text>
                <View style={styles.sectionCard}>
                    <Text style={styles.explainer}>
                        L’atleta può richiedere il collegamento al proprio genitore/tutore oppure il tutore può richiedere il collegamento indicando l’ID dell’atleta. La relazione è utilizzabile solo dopo verifica amministrativa fuori dall’app.
                    </Text>
                    <View style={styles.modeRow}>
                        <TouchableOpacity
                            style={[styles.modeButton, relationshipMode === 'ATHLETE' && styles.modeButtonActive]}
                            onPress={() => setRelationshipMode('ATHLETE')}
                            accessibilityRole="button"
                            accessibilityState={{ selected: relationshipMode === 'ATHLETE' }}
                        >
                            <Text style={[styles.modeText, relationshipMode === 'ATHLETE' && styles.modeTextActive]}>Sono l’atleta</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.modeButton, relationshipMode === 'GUARDIAN' && styles.modeButtonActive]}
                            onPress={() => setRelationshipMode('GUARDIAN')}
                            accessibilityRole="button"
                            accessibilityState={{ selected: relationshipMode === 'GUARDIAN' }}
                        >
                            <Text style={[styles.modeText, relationshipMode === 'GUARDIAN' && styles.modeTextActive]}>Sono il tutore</Text>
                        </TouchableOpacity>
                    </View>
                    <Text style={styles.fieldLabel}>
                        {relationshipMode === 'ATHLETE' ? 'ID account del genitore/tutore' : 'ID account dell’atleta'}
                    </Text>
                    <TextInput
                        value={counterpartId}
                        onChangeText={setCounterpartId}
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder="UUID account"
                        placeholderTextColor={colors.textMuted}
                        style={styles.textInput}
                        accessibilityLabel={relationshipMode === 'ATHLETE' ? 'ID account del genitore o tutore' : 'ID account dell’atleta'}
                    />
                    <View style={styles.modeRow}>
                        <TouchableOpacity
                            style={[styles.modeButton, relationshipType === 'PARENT' && styles.modeButtonActive]}
                            onPress={() => setRelationshipType('PARENT')}
                            accessibilityRole="button"
                            accessibilityState={{ selected: relationshipType === 'PARENT' }}
                        >
                            <Text style={[styles.modeText, relationshipType === 'PARENT' && styles.modeTextActive]}>Genitore</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.modeButton, relationshipType === 'LEGAL_GUARDIAN' && styles.modeButtonActive]}
                            onPress={() => setRelationshipType('LEGAL_GUARDIAN')}
                            accessibilityRole="button"
                            accessibilityState={{ selected: relationshipType === 'LEGAL_GUARDIAN' }}
                        >
                            <Text style={[styles.modeText, relationshipType === 'LEGAL_GUARDIAN' && styles.modeTextActive]}>Tutore legale</Text>
                        </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                        style={[styles.primaryButton, requestMutation.isPending && styles.disabledButton]}
                        onPress={() => requestMutation.mutate()}
                        disabled={requestMutation.isPending || !counterpartId.trim()}
                        accessibilityRole="button"
                        accessibilityLabel="Invia richiesta di collegamento tutore-atleta"
                    >
                        {requestMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Invia richiesta di collegamento</Text>}
                    </TouchableOpacity>
                    <Text style={styles.policyNote}>
                        Per gli atleti sotto i 18 anni il consenso ai dati Trainer richiede una relazione di tutela accettata da entrambe le parti e verificata dall’ADMIN. La data di nascita deve essere presente nel profilo; in caso contrario il backend blocca il consenso.
                    </Text>
                </View>

                <Text style={styles.sectionHeader}>Relazioni come atleta</Text>
                <View style={styles.sectionCard}>
                    {athleteRelationshipsQuery.isLoading ? <ActivityIndicator color={colors.primary} /> :
                        athleteRelationshipsQuery.isError ? (
                            <TouchableOpacity onPress={() => athleteRelationshipsQuery.refetch()} accessibilityRole="button">
                                <Text style={styles.errorText}>Impossibile caricare le relazioni. Tocca per riprovare.</Text>
                            </TouchableOpacity>
                        ) : (athleteRelationshipsQuery.data || []).length === 0 ? (
                            <Text style={styles.emptyText}>Non hai ancora relazioni di tutela associate.</Text>
                        ) : (athleteRelationshipsQuery.data || []).map(relationship => (
                            <View key={relationship.id} style={styles.relationshipRow}>
                                <View style={styles.flex}>
                                    <Text style={styles.rowTitle}>{relationship.guardianDisplayName || 'Genitore/tutore'}</Text>
                                    <Text style={styles.rowMeta}>{relationship.relationshipType} · {statusLabel(relationship)}</Text>
                                </View>
                                {relationship.status === 'PENDING' && !relationship.acceptedAt && relationship.requestedBy !== user?.id && (
                                    <TouchableOpacity onPress={() => acceptMutation.mutate(relationship.id)} disabled={acceptMutation.isPending} accessibilityRole="button" accessibilityLabel="Accetta richiesta di tutela">
                                        <Text style={styles.actionLink}>Accetta</Text>
                                    </TouchableOpacity>
                                )}
                                {relationship.status !== 'REVOKED' && relationship.status !== 'REJECTED' && (
                                    <TouchableOpacity onPress={() => confirmRevoke(relationship)} disabled={revokeMutation.isPending} accessibilityRole="button" accessibilityLabel="Revoca relazione di tutela">
                                        <Text style={styles.dangerText}>Revoca</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        ))}
                </View>

                <Text style={styles.sectionHeader}>Atleti collegati al tuo account tutore</Text>
                <View style={styles.sectionCard}>
                    {guardianRelationshipsQuery.isLoading ? <ActivityIndicator color={colors.primary} /> :
                        guardianRelationshipsQuery.isError ? (
                            <TouchableOpacity onPress={() => guardianRelationshipsQuery.refetch()} accessibilityRole="button">
                                <Text style={styles.errorText}>Impossibile caricare gli atleti collegati. Tocca per riprovare.</Text>
                            </TouchableOpacity>
                        ) : (guardianRelationshipsQuery.data || []).length === 0 ? (
                            <Text style={styles.emptyText}>Nessun atleta collegato. Puoi inviare una richiesta usando l’ID account dell’atleta.</Text>
                        ) : (guardianRelationshipsQuery.data || []).map(relationship => (
                            <View key={relationship.id} style={styles.relationshipRow}>
                                <View style={styles.flex}>
                                    <Text style={styles.rowTitle}>{relationship.athleteDisplayName || 'Atleta'}</Text>
                                    <Text style={styles.rowMeta}>{relationship.relationshipType} · {statusLabel(relationship)}</Text>
                                </View>
                                {relationship.status === 'PENDING' && !relationship.acceptedAt && relationship.requestedBy !== user?.id && (
                                    <TouchableOpacity onPress={() => acceptMutation.mutate(relationship.id)} disabled={acceptMutation.isPending} accessibilityRole="button" accessibilityLabel="Accetta richiesta di collegamento atleta">
                                        <Text style={styles.actionLink}>Accetta</Text>
                                    </TouchableOpacity>
                                )}
                                {relationship.status !== 'REVOKED' && (
                                    <TouchableOpacity onPress={() => confirmRevoke(relationship)} disabled={revokeMutation.isPending} accessibilityRole="button" accessibilityLabel="Revoca relazione con atleta">
                                        <Text style={styles.dangerText}>Revoca</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        ))}
                </View>

                {verifiedGuardianRelationships.length > 0 && (
                    <>
                        <Text style={styles.sectionHeader}>Consensi Trainer per gli atleti collegati</Text>
                        <View style={styles.sectionCard}>
                            {guardianInterestQueries.some(query => query.isLoading) ? <ActivityIndicator color={colors.primary} /> :
                                guardianInterestQueries.some(query => query.isError) ? (
                                    <Text style={styles.errorText}>Non è stato possibile leggere le richieste dell’atleta. Verifica che la relazione sia attiva e che l’atleta sia ancora minorenne, poi riprova.</Text>
                                ) : consentTargets.length === 0 ? (
                                    <Text style={styles.emptyText}>Non risultano richieste di interesse accettate dai Trainer per gli atleti collegati.</Text>
                                ) : consentTargets.map((target, index) => {
                                    const consent = consentQueries[index]?.data as TrainerDataAccessConsent | null | undefined
                                    const loading = consentQueries[index]?.isLoading
                                    const granted = consent?.status === 'GRANTED'
                                    return (
                                        <View key={`${target.athleteId}:${target.trainerId}`} style={styles.consentRow}>
                                            <Text style={styles.rowTitle}>{target.athleteName || 'Atleta'} · {target.trainerName || 'Trainer'}</Text>
                                            <Text style={styles.rowMeta}>Programma: {target.request.programTitle}</Text>
                                            {loading ? <ActivityIndicator color={colors.primary} /> : consentQueries[index]?.isError ? (
                                                <Text style={styles.errorText}>Stato del consenso non disponibile. Riprova ad aggiornare la schermata.</Text>
                                            ) : (
                                                <>
                                                    <Text style={[styles.rowMeta, granted ? styles.successText : styles.pendingText]}>
                                                        {granted ? 'Consenso attivo' : 'Consenso non attivo'}
                                                    </Text>
                                                    <TouchableOpacity
                                                        style={[styles.primaryButton, granted && styles.dangerButton]}
                                                        onPress={() => confirmConsent(target, !granted)}
                                                        disabled={consentMutation.isPending}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={granted ? 'Revoca consenso al Trainer' : 'Autorizza il Trainer'}
                                                    >
                                                        <Text style={styles.primaryButtonText}>{granted ? 'Revoca consenso' : 'Autorizza Trainer'}</Text>
                                                    </TouchableOpacity>
                                                </>
                                            )}
                                        </View>
                                    )
                                })}
                        </View>
                    </>
                )}

                {isAdmin && (
                    <>
                        <Text style={styles.sectionHeader}>Gestione utenti e ruoli</Text>
                        <AdminUserManagementSection />
                        <Text style={styles.sectionHeader}>Verifica amministrativa delle relazioni</Text>
                        <View style={styles.sectionCard}>
                            <Text style={styles.explainer}>
                                Verificare solo dopo aver controllato fuori dall’app identità e titolo di rappresentanza. Per approvare, inserire il riferimento della pratica dopo il controllo esterno. Per respingere, indicare una motivazione chiara: la decisione viene registrata sulla relazione e comunicata a entrambe le persone. Non inserire dati personali sensibili o dettagli dei documenti.
                            </Text>
                            {pendingRelationshipsQuery.isLoading ? <ActivityIndicator color={colors.primary} /> :
                                pendingRelationshipsQuery.isError ? (
                                    <TouchableOpacity onPress={() => pendingRelationshipsQuery.refetch()} accessibilityRole="button">
                                        <Text style={styles.errorText}>Impossibile caricare le richieste. Tocca per riprovare.</Text>
                                    </TouchableOpacity>
                                ) : (pendingRelationshipsQuery.data || []).length === 0 ? (
                                    <Text style={styles.emptyText}>Nessuna relazione in attesa di verifica.</Text>
                                ) : (pendingRelationshipsQuery.data || []).map(relationship => (
                                    <View key={relationship.id} style={styles.consentRow}>
                                        <Text style={styles.rowTitle}>{relationship.athleteDisplayName || relationship.athleteId} ↔ {relationship.guardianDisplayName || relationship.guardianId}</Text>
                                        <Text style={styles.rowMeta}>{relationship.relationshipType} · Richiedente: {relationship.requestedBy}</Text>
                                        <TextInput
                                            value={verificationReferences[relationship.id] || ''}
                                            onChangeText={value => setVerificationReferences(current => ({ ...current, [relationship.id]: value }))}
                                            placeholder="Riferimento verifica documentale"
                                            placeholderTextColor={colors.textMuted}
                                            style={styles.textInput}
                                            accessibilityLabel="Riferimento della verifica amministrativa"
                                        />
                                        <TouchableOpacity
                                            style={styles.primaryButton}
                                            disabled={verifyMutation.isPending || rejectMutation.isPending || !(verificationReferences[relationship.id] || '').trim()}
                                            onPress={() => verifyMutation.mutate({
                                                relationshipId: relationship.id,
                                                reference: (verificationReferences[relationship.id] || '').trim(),
                                            })}
                                            accessibilityRole="button"
                                            accessibilityLabel="Conferma verifica della relazione"
                                        >
                                            <Text style={styles.primaryButtonText}>Verifica relazione</Text>
                                        </TouchableOpacity>
                                        <TextInput
                                            value={rejectionReasons[relationship.id] || ''}
                                            onChangeText={value => setRejectionReasons(current => ({ ...current, [relationship.id]: value }))}
                                            placeholder="Motivazione del rifiuto (minimo 5 caratteri)"
                                            placeholderTextColor={colors.textMuted}
                                            style={styles.textInput}
                                            accessibilityLabel="Motivazione amministrativa del rifiuto"
                                            multiline
                                        />
                                        <TouchableOpacity
                                            style={[styles.primaryButton, styles.dangerButton]}
                                            disabled={verifyMutation.isPending || rejectMutation.isPending || (rejectionReasons[relationship.id] || '').trim().length < 5}
                                            onPress={() => rejectMutation.mutate({
                                                relationshipId: relationship.id,
                                                reason: (rejectionReasons[relationship.id] || '').trim(),
                                            })}
                                            accessibilityRole="button"
                                            accessibilityLabel="Respingi richiesta di tutela"
                                        >
                                            <Text style={styles.primaryButtonText}>Respingi richiesta</Text>
                                        </TouchableOpacity>
                                    </View>
                                ))}
                        </View>
                    </>
                )}

                <Text style={styles.sectionHeader}>Generale</Text>
                <View style={styles.sectionCard}>
                    <View style={styles.settingItem}>
                        <View style={styles.settingIconLabel}><Bell size={20} color={colors.primary} /><Text style={styles.settingLabel}>Notifiche Push</Text></View>
                        <Text style={[styles.settingValueText, pushStatus === 'enabled' && styles.successText]}>
                            {pushStatus === 'enabled' ? 'Attive su questo dispositivo' : pushStatus === 'denied' ? 'Permesso non concesso' : pushStatus === 'error' ? 'Registrazione non riuscita' : 'Da verificare'}
                        </Text>
                    </View>
                    <Text style={styles.explainer}>Attiva le notifiche per ricevere i promemoria degli allenamenti AI anche quando MVPiQ è in background. Puoi revocare il permesso in qualsiasi momento dalle impostazioni del dispositivo.</Text>
                    <TouchableOpacity style={styles.primaryButton} onPress={() => void enablePushNotifications()} disabled={pushLoading}>
                        {pushLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{pushStatus === 'enabled' ? 'Aggiorna registrazione dispositivo' : 'Attiva notifiche push'}</Text>}
                    </TouchableOpacity>
                    <View style={[styles.settingItem, styles.settingItemBorder]}>
                        <View style={styles.settingIconLabel}><Moon size={20} color={colors.primary} /><Text style={styles.settingLabel}>Tema Scuro</Text></View>
                        <Text style={styles.settingValueText}>Sempre attivo</Text>
                    </View>
                </View>

                <Text style={styles.sectionHeader}>Sicurezza & Account</Text>
                <View style={styles.sectionCard}>
                    <View style={styles.settingItem}>
                        <View style={styles.settingIconLabel}><Shield size={20} color={colors.primary} /><Text style={styles.settingLabel}>Permessi e Ruoli (RBAC)</Text></View>
                        <Text style={styles.settingValueText}>Gestione disponibile nelle funzioni account</Text>
                    </View>
                    <View style={[styles.settingItem, styles.settingItemBorder]}>
                        <View style={styles.settingIconLabel}><Info size={20} color={colors.primary} /><Text style={styles.settingLabel}>Informazioni sull'app</Text></View>
                        <Text style={styles.settingValueText}>v1.0.0-SNAPSHOT</Text>
                    </View>
                </View>

                <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
                    <LogOut size={20} color="#EF4444" style={{ marginRight: 10 }} />
                    <Text style={styles.logoutText}>Disconnettiti dall'Account</Text>
                </TouchableOpacity>
            </ScrollView>
            <CustomAlert {...alert} />
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0B0F1A', padding: 20 },
    scrollContent: { paddingBottom: 40 },
    header: { marginBottom: 20 },
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFFFFF' },
    subtitle: { fontSize: 14, color: '#9CA3AF', marginTop: 4 },
    accountCard: { backgroundColor: '#1F2937', borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 24, borderWidth: 1, borderColor: '#374151' },
    avatarCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    avatarText: { color: '#FFF', fontSize: 22, fontWeight: 'bold' },
    accountInfo: { flex: 1 },
    userName: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    userEmail: { color: '#9CA3AF', fontSize: 13, marginTop: 2 },
    accountId: { color: colors.textMuted, fontSize: 10, marginTop: 5 },
    rolesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 },
    roleBadge: { backgroundColor: '#111827', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
    roleText: { color: colors.primary, fontSize: 10, fontWeight: 'bold' },
    sectionHeader: { color: '#9CA3AF', fontSize: 13, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 },
    sectionCard: { backgroundColor: '#1F2937', borderRadius: 16, marginBottom: 20, borderWidth: 1, borderColor: '#374151', padding: 14, overflow: 'hidden' },
    settingItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 4 },
    settingItemBorder: { borderTopWidth: 1, borderTopColor: '#374151', paddingTop: 14, marginTop: 10 },
    settingIconLabel: { flexDirection: 'row', alignItems: 'center' },
    settingLabel: { color: '#FFF', fontSize: 15, fontWeight: '500', marginLeft: 12 },
    settingValueText: { color: '#9CA3AF', fontSize: 13 },
    explainer: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 12 },
    modeRow: { flexDirection: 'row', gap: 8, marginVertical: 8 },
    modeButton: { flex: 1, borderRadius: 9, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: colors.cardBorder, backgroundColor: colors.background },
    modeButtonActive: { borderColor: colors.primary, backgroundColor: '#3A2614' },
    modeText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
    modeTextActive: { color: colors.primary },
    fieldLabel: { color: colors.textPrimary, fontSize: 12, fontWeight: '700', marginTop: 6 },
    textInput: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, color: colors.textPrimary, padding: 11, marginTop: 7, fontSize: 13 },
    primaryButton: { backgroundColor: colors.primary, borderRadius: 9, padding: 11, alignItems: 'center', marginTop: 10 },
    primaryButtonText: { color: '#fff', fontSize: 12, fontWeight: '800' },
    disabledButton: { opacity: 0.5 },
    dangerButton: { backgroundColor: '#991B1B' },
    dangerText: { color: colors.warning, fontSize: 12, fontWeight: '800' },
    actionLink: { color: colors.primary, fontSize: 12, fontWeight: '800', marginRight: 12 },
    emptyText: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
    errorText: { color: colors.warning, fontSize: 12 },
    relationshipRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    flex: { flex: 1 },
    rowTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
    rowMeta: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
    successText: { color: colors.success },
    pendingText: { color: colors.warning },
    policyNote: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 12 },
    consentRow: { borderTopWidth: 1, borderTopColor: colors.cardBorder, paddingTop: 12, marginTop: 10 },
    logoutButton: { backgroundColor: 'rgba(239, 68, 68, 0.12)', borderRadius: 16, padding: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.3)', marginTop: 10 },
    logoutText: { color: '#EF4444', fontSize: 15, fontWeight: 'bold' },
})
