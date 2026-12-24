import React, { useContext, useEffect, useState } from 'react'
import { View, Text, Image, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl, Linking, Alert } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { UserRole } from '@/features/auth/types/auth.types'
import { colors } from '@/shared/theme/colors'
import { globalStyles } from '@/shared/theme/globalStyles'
import { useCustomAlert, CustomAlert } from '@/shared/components/CustomAlert'
import { deleteMedia, fetchMyMedia, fetchPublicMedia, MediaAsset, uploadMediaVideo } from '../api/media.api'
import { getPublicTeams, PublicTeam } from '@/features/teams/api/organizationTeams.api'

export default function MediaScreen() {
    const auth = useContext(AuthContext)
    const userId = auth?.user?.id ?? ''
    const isGuest = auth?.activeRole === UserRole.GUEST
    const qc = useQueryClient()
    const { alert, showError, showSuccess } = useCustomAlert()
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [visibility, setVisibility] = useState<'PRIVATE' | 'PUBLIC'>('PRIVATE')
    const [activeTab, setActiveTab] = useState<'MINE' | 'COMMUNITY'>(isGuest ? 'COMMUNITY' : 'MINE')
    const [teamSearch, setTeamSearch] = useState('')
    useEffect(() => { if (isGuest) setActiveTab('COMMUNITY') }, [isGuest])
    const mediaQuery = useQuery({ queryKey: ['my-media', userId], queryFn: () => fetchMyMedia(userId), enabled: !!userId && !isGuest })
    const publicQuery = useQuery({ queryKey: ['public-media'], queryFn: fetchPublicMedia, enabled: activeTab === 'COMMUNITY' })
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
            uploadMediaVideo(userId, asset, title.trim() || asset.fileName || 'Video allenamento', description.trim(), visibility),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-media', userId] }); setTitle(''); setDescription(''); showSuccess('Video caricato', 'Il contenuto è stato aggiunto alla tua raccolta.') },
        onError: (e: any) => showError('Upload non riuscito', e?.response?.data?.message || e.message || 'Errore durante il caricamento'),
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
                    <TouchableOpacity onPress={() => Linking.openURL(item.storageUrl)}><Text style={styles.action}>Apri video</Text></TouchableOpacity>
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
                                {(['PRIVATE', 'PUBLIC'] as const).map(v => (
                                    <TouchableOpacity key={v} onPress={() => setVisibility(v)} accessibilityRole="radio" accessibilityState={{ selected: visibility === v }} style={[styles.visibilityChip, visibility === v && styles.visibilityChipActive]}>
                                        <Text style={[styles.visibilityText, visibility === v && { color: '#fff' }]}>{v === 'PRIVATE' ? 'Privato' : 'Pubblico'}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <TouchableOpacity style={styles.uploadButton} onPress={chooseVideo} disabled={uploadMutation.isPending}>
                                {uploadMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.uploadButtonText}>＋ Seleziona e carica video</Text>}
                            </TouchableOpacity>
                            <Text style={styles.limit}>Solo video · massimo 60 secondi e 10 MB per caricamento.</Text>
                        </View>}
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
