import React, { useContext, useEffect, useState } from 'react'
import { View, Text, Image, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl, Linking, Alert } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { UserRole } from '@/features/auth/types/auth.types'
import { colors } from '@/shared/theme/colors'
import { globalStyles } from '@/shared/theme/globalStyles'
import { useCustomAlert, CustomAlert } from '@/shared/components/CustomAlert'
import { deleteMedia, fetchMyMedia, fetchPublicMedia, fetchVideosByAthlete, grantMediaPublicationConsent, revokeMediaPublicationConsent, MediaAsset, uploadMediaVideo } from '../api/media.api'
import { getPublicTeams, PublicTeam } from '@/features/teams/api/organizationTeams.api'
import { getPlayerByUserId } from '@/features/profile/api/profile.api'
import { getMyGuardianRelationships } from '@/features/trainer/api/trainer.api'

export default function MediaScreen() {
    const auth = useContext(AuthContext)
    const userId = auth?.user?.id ?? ''
    const isGuest = auth?.activeRole === UserRole.GUEST
    const qc = useQueryClient()
    const { alert, showError, showSuccess } = useCustomAlert()
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [activeTab, setActiveTab] = useState<'MINE' | 'COMMUNITY'>(isGuest ? 'COMMUNITY' : 'MINE')
    const [teamSearch, setTeamSearch] = useState('')
    const [publicationAcknowledgements, setPublicationAcknowledgements] = useState<Record<string, boolean>>({})
    useEffect(() => { if (isGuest) setActiveTab('COMMUNITY') }, [isGuest])
    const mediaQuery = useQuery({ queryKey: ['my-media', userId], queryFn: () => fetchMyMedia(userId), enabled: !!userId && !isGuest })
    const publicQuery = useQuery({ queryKey: ['public-media'], queryFn: fetchPublicMedia, enabled: activeTab === 'COMMUNITY' })
    const playerProfileQuery = useQuery({
        queryKey: ['media-player-consent-profile', userId],
        queryFn: () => getPlayerByUserId(userId),
        enabled: !!userId && auth?.activeRole === UserRole.PLAYER,
        retry: 1,
    })
    const guardianRelationshipsQuery = useQuery({
        queryKey: ['media-guardian-relationships', userId],
        queryFn: getMyGuardianRelationships,
        enabled: !!userId,
        retry: 1,
    })
    const verifiedGuardianRelationships = (guardianRelationshipsQuery.data || []).filter(
        relationship => relationship.status === 'VERIFIED' && !!relationship.acceptedAt
            && !!relationship.acceptedBy && !!relationship.verifiedAt
            && !!relationship.verifiedBy && relationship.verificationReferencePresent === true
    )
    const guardianMediaQueries = useQueries({
        queries: verifiedGuardianRelationships.map(relationship => ({
            queryKey: ['guardian-private-media', relationship.athleteId, userId],
            queryFn: () => fetchVideosByAthlete(relationship.athleteId, userId),
            enabled: !!userId,
            retry: 1,
        })),
    })
    const guardianMediaItems = verifiedGuardianRelationships.flatMap((relationship, index) =>
        (guardianMediaQueries[index]?.data || []).map(asset => ({ relationship, asset }))
    )
    const birthDate = playerProfileQuery.data?.birthDate
    const age = birthDate ? (() => {
        const born = new Date(birthDate)
        if (Number.isNaN(born.getTime())) return null
        const today = new Date()
        let years = today.getFullYear() - born.getFullYear()
        if (today.getMonth() < born.getMonth()
            || (today.getMonth() === born.getMonth() && today.getDate() < born.getDate())) years--
        return years
    })() : null

    const publicTeamsQuery = useQuery({
        queryKey: ['public-teams', teamSearch.trim()],
        queryFn: () => getPublicTeams(teamSearch.trim()),
        enabled: isGuest,
        staleTime: 60_000,
        retry: 1,
    })
    const activeQuery = !isGuest && activeTab === 'MINE' ? mediaQuery : publicQuery
    const visibleItems = activeQuery.data || []
    const refreshActive = async () => { await activeQuery.refetch() }
    const uploadMutation = useMutation({
        mutationFn: (asset: { uri: string; fileName?: string | null; mimeType?: string | null }) =>
            uploadMediaVideo(userId, asset, title.trim() || asset.fileName || 'Video allenamento', description.trim(), 'PRIVATE'),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-media', userId] }); setTitle(''); setDescription(''); showSuccess('Video caricato', 'Il contenuto è stato aggiunto alla tua raccolta.') },
        onError: (e: any) => showError('Upload non riuscito', e?.response?.data?.message || e.message || 'Errore durante il caricamento'),
    })
    const publicationConsentMutation = useMutation({
        mutationFn: (input: { mediaId: string; guardianRelationshipId?: string }) =>
            grantMediaPublicationConsent(input.mediaId, input.guardianRelationshipId),
        onSuccess: async (_result, variables) => {
            setPublicationAcknowledgements(current => ({ ...current, [variables.mediaId]: false }))
            await Promise.all([
                qc.invalidateQueries({ queryKey: ['my-media', userId] }),
                qc.invalidateQueries({ queryKey: ['public-media'] }),
                qc.invalidateQueries({ queryKey: ['guardian-private-media'] }),
            ])
            showSuccess('Consenso registrato', 'La decisione è stata registrata. Il video è pubblicabile solo finché il consenso e i requisiti di tutela restano validi.')
        },
        onError: (e: any) => showError('Consenso non registrato', e?.response?.data?.message || e.message || 'Verifica i requisiti di età e tutela.'),
    })

    const revokePublicationMutation = useMutation({
        mutationFn: revokeMediaPublicationConsent,
        onSuccess: async () => {
            await Promise.all([
                qc.invalidateQueries({ queryKey: ['my-media', userId] }),
                qc.invalidateQueries({ queryKey: ['public-media'] }),
                qc.invalidateQueries({ queryKey: ['guardian-private-media'] }),
            ])
            showSuccess('Consenso revocato', 'Il video è tornato privato. I nuovi accessi pubblici sono bloccati; eventuali link già emessi scadono entro 60 secondi.')
        },
        onError: (e: any) => showError('Revoca non riuscita', e?.response?.data?.message || e.message || 'Impossibile revocare il consenso.'),
    })
    const deleteMutation = useMutation({
        mutationFn: (id: string) => deleteMedia(userId, id),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['my-media', userId] }),
        onError: (e: any) => showError('Errore', e?.response?.data?.message || 'Impossibile eliminare il video'),
    })

    const chooseVideo = async () => {
        try {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (!permission.granted) { showError('Permesso necessario', 'Consenti l’accesso alla libreria per selezionare un video.'); return }
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'] as any, allowsEditing: false, videoMaxDuration: 60, quality: 1 })
        if (result.canceled || !result.assets?.[0]) return
        const asset = result.assets[0]
        if (asset.fileSize && asset.fileSize > 10 * 1024 * 1024) {
            showError('Video troppo grande', 'Per questa versione il limite di caricamento è 10 MB.')
            return
        }
        uploadMutation.mutate({ uri: asset.uri, fileName: asset.fileName, mimeType: asset.mimeType })
        } catch (error: any) {
            showError('Libreria non disponibile', error?.message || 'Non è stato possibile selezionare il video.')
        }
    }

    const confirmDelete = (item: MediaAsset) => Alert.alert('Elimina video', 'Vuoi eliminare definitivamente questo video?', [
        { text: 'Annulla', style: 'cancel' },
        { text: 'Elimina', style: 'destructive', onPress: () => deleteMutation.mutate(item.id) },
    ])

    const renderItem = ({ item }: { item: MediaAsset }) => (
        <View style={styles.card}>
            <View style={styles.videoIcon}><Text style={{ fontSize: 28 }}>▶</Text></View>
            <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{item.title || 'Video allenamento'}</Text>
                {!!item.description && <Text style={styles.itemDescription}>{item.description}</Text>}
                <Text style={styles.itemMeta}>{item.visibility || 'PRIVATE'} · {item.createdAt ? new Date(item.createdAt).toLocaleDateString('it-IT') : 'Caricato'}</Text>
                <View style={styles.actions}>
                    <TouchableOpacity onPress={() => item.storageUrl ? Linking.openURL(item.storageUrl) : showError('Video non disponibile', 'Il contenuto privato non è accessibile da questo account.') } disabled={!item.storageUrl}><Text style={styles.action}>Apri video</Text></TouchableOpacity>
                    {activeTab === 'MINE' ? <TouchableOpacity onPress={() => confirmDelete(item)} disabled={deleteMutation.isPending}><Text style={[styles.action, { color: '#ef4444' }]}>Elimina</Text></TouchableOpacity> : <Text style={styles.itemMeta}>{item.ownerDisplayName || 'Giocatore'}</Text>}
                </View>
            </View>
        </View>
    )

    return (
        <View style={globalStyles.container}>
            <CustomAlert {...alert} />
            <FlatList
                data={visibleItems}
                keyExtractor={item => item.id}
                renderItem={renderItem}
                contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
                refreshControl={<RefreshControl refreshing={activeQuery.isRefetching} onRefresh={() => { void refreshActive() }} tintColor={colors.primary} />}
                ListHeaderComponent={
                    <View>
                        <Text style={styles.heading} accessibilityRole="header">{isGuest ? 'Scopri MVPiQ Hoops' : 'Media'}</Text>
                        <Text style={styles.subtitle}>{isGuest ? 'Esplora le squadre che hanno scelto di essere visibili e i contenuti pubblici della community.' : 'Raccogli i video delle tue sessioni e scopri i contenuti condivisi dagli altri atleti.'}</Text>
                        {isGuest && (
                            <View style={styles.publicTeamsPanel}>
                                <Text style={styles.sectionTitle}>Squadre pubbliche</Text>
                                <Text style={styles.teamSearchHint}>Sono mostrate solo le squadre che hanno attivato la visibilità pubblica. Roster e dati dei membri restano privati.</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Cerca per nome squadra o sport"
                                    placeholderTextColor={colors.textSecondary}
                                    value={teamSearch}
                                    onChangeText={setTeamSearch}
                                    autoCapitalize="none"
                                    returnKeyType="search"
                                />
                                {publicTeamsQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
                                {publicTeamsQuery.isError ? <View accessibilityRole="alert"><Text style={styles.empty}>Non è stato possibile caricare le squadre.</Text><TouchableOpacity onPress={() => { void publicTeamsQuery.refetch() }} accessibilityRole="button" accessibilityLabel="Riprova a caricare le squadre"><Text style={styles.action}>Riprova</Text></TouchableOpacity></View> : null}
                                {!publicTeamsQuery.isLoading && !publicTeamsQuery.isError && (publicTeamsQuery.data ?? []).length === 0
                                    ? <Text style={styles.empty}>Nessuna squadra pubblica trovata.</Text>
                                    : null}
                                {(publicTeamsQuery.data ?? []).map(team => <PublicTeamCard key={team.id} team={team} />)}
                            </View>
                        )}
                        <View style={styles.tabs}>
                            {!isGuest && <TouchableOpacity onPress={() => setActiveTab('MINE')} accessibilityRole="tab" accessibilityState={{ selected: activeTab === 'MINE' }} style={[styles.tab, activeTab === 'MINE' && styles.tabActive]}><Text style={[styles.tabText, activeTab === 'MINE' && styles.tabTextActive]}>I miei contenuti</Text></TouchableOpacity>}
                            <TouchableOpacity onPress={() => setActiveTab('COMMUNITY')} accessibilityRole="tab" accessibilityState={{ selected: activeTab === 'COMMUNITY' }} style={[styles.tab, activeTab === 'COMMUNITY' && styles.tabActive]}><Text style={[styles.tabText, activeTab === 'COMMUNITY' && styles.tabTextActive]}>Community</Text></TouchableOpacity>
                        </View>
                        {activeTab === 'MINE' && !isGuest && <View style={styles.uploadPanel}>
                            <Text style={styles.panelTitle}>Carica un video</Text>
                            <TextInput style={styles.input} placeholder="Titolo del video" placeholderTextColor={colors.textSecondary} value={title} onChangeText={setTitle} />
                            <TextInput style={[styles.input, { minHeight: 70 }]} placeholder="Descrizione (facoltativa)" placeholderTextColor={colors.textSecondary} value={description} onChangeText={setDescription} multiline />
                            <View style={styles.visibilityRow}>
                                <View style={[styles.visibilityChip, styles.visibilityChipActive]}>
                                    <Text style={[styles.visibilityText, { color: '#fff' }]}>Privato</Text>
                                </View>
                            </View>
                            <Text style={styles.limit}>La pubblicazione è temporaneamente disattivata: sarà riabilitata solo con consenso specifico e tutela verificata.</Text>
                            <TouchableOpacity style={styles.uploadButton} onPress={chooseVideo} disabled={uploadMutation.isPending}>
                                {uploadMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.uploadButtonText}>＋ Seleziona e carica video</Text>}
                            </TouchableOpacity>
                            <Text style={styles.limit}>Solo video · massimo 60 secondi e 10 MB per caricamento.</Text>
                        </View>}
                    {activeTab === 'MINE' && !isGuest && activeQuery.data?.map(item => (
                        <View key={item.id} style={styles.consentPanel}>
                            <Text style={styles.consentTitle}>Condivisione · {item.title || 'Video'}</Text>
                            {item.visibility === 'PUBLIC'
                                ? <>
                                    <Text style={styles.consentBody}>Il video risulta pubblicato. Puoi revocare subito il consenso: i nuovi accessi pubblici saranno bloccati e gli eventuali link già emessi scadranno entro 60 secondi.</Text>
                                    <TouchableOpacity
                                        style={[styles.consentButton, revokePublicationMutation.isPending && styles.consentButtonDisabled]}
                                        disabled={revokePublicationMutation.isPending}
                                        onPress={() => Alert.alert('Revocare il consenso?', 'Il video tornerà privato e non sarà più mostrato nella community.', [
                                            { text: 'Annulla', style: 'cancel' },
                                            { text: 'Revoca consenso', style: 'destructive', onPress: () => revokePublicationMutation.mutate(item.id) },
                                        ])}
                                        accessibilityRole="button"
                                    >
                                        <Text style={styles.consentButtonText}>Revoca consenso</Text>
                                    </TouchableOpacity>
                                </>
                                : auth?.activeRole !== UserRole.PLAYER
                                    ? <Text style={styles.consentBody}>La pubblicazione è riservata al titolare di un profilo atleta maggiorenne oppure al tutore verificato di un atleta minorenne.</Text>
                                    : age === null
                                        ? <Text style={styles.consentBody}>Completa prima la data di nascita nel profilo atleta. Senza una data valida non è possibile concedere il consenso.</Text>
                                        : age < 18
                                            ? <Text style={styles.consentBody}>Per un atleta minorenne il consenso deve essere concesso dal tutore verificato. Il tutore deve accedere al proprio account e usare la sezione dedicata qui sotto.</Text>
                                            : <>
                                                <Text style={styles.consentBody}>Informativa: autorizzi la pubblicazione di questo specifico video, visibile a chiunque. Il nome visualizzato può accompagnare il contenuto. Puoi revocare il consenso; i nuovi accessi saranno bloccati, mentre un link già emesso può restare valido fino a 60 secondi.</Text>
                                                <TouchableOpacity onPress={() => setPublicationAcknowledgements(current => ({ ...current, [item.id]: !current[item.id] }))} accessibilityRole="checkbox" accessibilityState={{ checked: !!publicationAcknowledgements[item.id] }}>
                                                    <Text style={styles.consentCheck}>{publicationAcknowledgements[item.id] ? '☑' : '☐'} Ho letto l’informativa e autorizzo la pubblicazione di questo video.</Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    style={[styles.consentButton, (!publicationAcknowledgements[item.id] || publicationConsentMutation.isPending) && styles.consentButtonDisabled]}
                                                    disabled={!publicationAcknowledgements[item.id] || publicationConsentMutation.isPending}
                                                    onPress={() => publicationConsentMutation.mutate({ mediaId: item.id })}
                                                    accessibilityRole="button"
                                                >
                                                    <Text style={styles.consentButtonText}>Concedi consenso per questo video</Text>
                                                </TouchableOpacity>
                                            </>}
                        </View>
                    ))}
                    {guardianRelationshipsQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
                    {guardianMediaItems.length > 0 && (
                        <View style={styles.guardianPanel}>
                            <Text style={styles.consentTitle}>Consensi video degli atleti sotto tutela</Text>
                            <Text style={styles.consentBody}>Questa sezione mostra solo i metadati dei video degli atleti per cui risulti tutore verificato. L'originale privato non viene aperto né condiviso automaticamente.</Text>
                            {guardianMediaItems.map(({ relationship, asset }) => (
                                <View key={asset.id} style={styles.guardianMediaItem}>
                                    <Text style={styles.itemTitle}>{asset.title || 'Video allenamento'}</Text>
                                    <Text style={styles.itemMeta}>{relationship.athleteDisplayName || 'Atleta'} · {asset.visibility || 'PRIVATE'}</Text>
                                    <Text style={styles.consentBody}>Concedendo il consenso, autorizzi la pubblicazione pubblica di questo singolo video per conto dell’atleta minorenne. La decisione è registrata con il riferimento della relazione di tutela verificata.</Text>
                                    <TouchableOpacity onPress={() => setPublicationAcknowledgements(current => ({ ...current, [asset.id]: !current[asset.id] }))} accessibilityRole="checkbox" accessibilityState={{ checked: !!publicationAcknowledgements[asset.id] }}>
                                        <Text style={styles.consentCheck}>{publicationAcknowledgements[asset.id] ? '☑' : '☐'} Ho letto l’informativa e autorizzo la pubblicazione per questo atleta.</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.consentButton, (!publicationAcknowledgements[asset.id] || publicationConsentMutation.isPending) && styles.consentButtonDisabled]}
                                        disabled={!publicationAcknowledgements[asset.id] || publicationConsentMutation.isPending}
                                        onPress={() => publicationConsentMutation.mutate({ mediaId: asset.id, guardianRelationshipId: relationship.id })}
                                        accessibilityRole="button"
                                    >
                                        <Text style={styles.consentButtonText}>Concedi consenso come tutore</Text>
                                    </TouchableOpacity>
                                    {asset.visibility === 'PUBLIC' && (
                                        <TouchableOpacity
                                            style={[styles.consentButton, revokePublicationMutation.isPending && styles.consentButtonDisabled]}
                                            disabled={revokePublicationMutation.isPending}
                                            onPress={() => Alert.alert('Revocare il consenso?', 'Il video tornerà privato e non sarà più mostrato nella community.', [
                                                { text: 'Annulla', style: 'cancel' },
                                                { text: 'Revoca consenso', style: 'destructive', onPress: () => revokePublicationMutation.mutate(asset.id) },
                                            ])}
                                            accessibilityRole="button"
                                        >
                                            <Text style={styles.consentButtonText}>Revoca consenso del tutore</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ))}
                        </View>
                    )}

                        <Text style={styles.sectionTitle}>{activeTab === 'MINE' && !isGuest ? 'I miei contenuti' : 'Video pubblici della community'}</Text>
                        {activeQuery.isLoading && <ActivityIndicator color={colors.primary} />}
                        {activeQuery.isError && <View accessibilityRole="alert"><Text style={styles.empty}>Impossibile caricare i contenuti.</Text><TouchableOpacity onPress={() => { void refreshActive() }} accessibilityRole="button" accessibilityLabel="Riprova a caricare i contenuti"><Text style={styles.action}>Riprova</Text></TouchableOpacity></View>}
                    </View>
                }
                ListEmptyComponent={!activeQuery.isLoading && !activeQuery.isError ? <Text style={styles.empty}>{activeTab === 'MINE' && !isGuest ? 'Non hai ancora caricato video.' : 'Non ci sono ancora video pubblici.'}</Text> : null}
            />
        </View>
    )
}

const styles = StyleSheet.create({
    heading: { color: colors.textPrimary, fontSize: 25, fontWeight: '800', marginBottom: 4 },
    consentPanel: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 14, padding: 14, marginBottom: 12 },
    guardianPanel: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 14, padding: 14, marginBottom: 18 },
    guardianMediaItem: { borderTopWidth: 1, borderTopColor: colors.cardBorder, paddingTop: 12, marginTop: 12 },
    consentTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', marginBottom: 8 },
    consentBody: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 10 },
    consentCheck: { color: colors.textPrimary, fontSize: 13, lineHeight: 20, marginVertical: 8 },
    consentButton: { backgroundColor: colors.primary, borderRadius: 10, padding: 12, alignItems: 'center', marginTop: 8 },
    consentButtonDisabled: { opacity: 0.45 },
    consentButtonText: { color: '#fff', fontSize: 13, fontWeight: '700' },

    publicTeamsPanel: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 14, padding: 14, marginBottom: 18 },
    teamSearchHint: { color: colors.textSecondary, fontSize: 11, lineHeight: 16, marginBottom: 10 },
    publicTeamCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.background, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 10, padding: 11, marginTop: 8, gap: 10 },
    publicTeamLogo: { width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    publicTeamLogoImage: { width: 42, height: 42, borderRadius: 10 },
    publicTeamName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
    publicTeamMeta: { color: colors.textSecondary, fontSize: 11, marginTop: 3 },
    subtitle: { color: colors.textSecondary, fontSize: 13, marginBottom: 16 },
    tabs: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    tab: { flex: 1, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, padding: 10, alignItems: 'center' },
    tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    tabText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
    tabTextActive: { color: '#fff' },
    uploadPanel: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 14, padding: 14, marginBottom: 20 },
    panelTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 10 },
    input: { backgroundColor: colors.background, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 9, padding: 11, color: colors.textPrimary, marginBottom: 9 },
    visibilityRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
    visibilityChip: { flex: 1, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 8, padding: 8, alignItems: 'center' },
    visibilityChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    visibilityText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
    uploadButton: { backgroundColor: colors.primary, borderRadius: 10, padding: 13, alignItems: 'center' },
    uploadButtonText: { color: '#fff', fontWeight: '700' },
    limit: { color: colors.textSecondary, fontSize: 11, marginTop: 8 },
    sectionTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: 10 },
    card: { flexDirection: 'row', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 12, padding: 12, marginBottom: 10, gap: 12 },
    videoIcon: { width: 58, height: 58, borderRadius: 10, backgroundColor: '#1a2540', alignItems: 'center', justifyContent: 'center' },
    itemTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
    itemDescription: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
    itemMeta: { color: colors.textSecondary, fontSize: 11, marginTop: 5 },
    actions: { flexDirection: 'row', gap: 18, marginTop: 9 },
    action: { color: colors.primary, fontWeight: '700', fontSize: 12 },
    empty: { color: colors.textSecondary, textAlign: 'center', paddingVertical: 25 },
})


function PublicTeamCard({ team }: { team: PublicTeam }) {
    const [logoFailed, setLogoFailed] = useState(false)
    return (
        <View style={styles.publicTeamCard}>
            <View style={[styles.publicTeamLogo, { backgroundColor: team.primaryColor || colors.primary, borderColor: team.secondaryColor || colors.background, borderWidth: 2 }]}>
                {!!team.logoUrl && !logoFailed
                    ? <Image source={{ uri: team.logoUrl }} style={styles.publicTeamLogoImage} onError={() => setLogoFailed(true)} />
                    : <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>{team.name.trim().charAt(0).toUpperCase() || 'S'}</Text>}
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.publicTeamName}>{team.name}</Text>
                <Text style={styles.publicTeamMeta}>{team.sportName || team.sportCode}{team.ageGroup ? ' · ' + team.ageGroup : ''}</Text>
                {!!team.organizationName && <Text style={styles.publicTeamMeta}>{team.organizationName}</Text>}
                {!!team.genderCategory && <Text style={styles.publicTeamMeta}>{team.genderCategory}</Text>}
            </View>
        </View>
    )
}
