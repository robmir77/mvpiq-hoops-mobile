import React, { useContext, useEffect, useState } from 'react'
import {
    ActivityIndicator,
    Alert,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { AuthContext } from '@/features/auth/context/AuthContext'
import {
    addOrganizationMember,
    addTeamMember,
    createOrganization,
    createOrganizationTeam,
    getMyOrganizations,
    getMyTeams,
    getOrganizationTeams,
    getTeamMembers,
    Organization,
    OrganizationMembershipRole,
    OrganizationTeam,
    TeamMember,
    TeamMembershipRole,
} from '../api/organizationTeams.api'

type ModalKind = 'organization' | 'team' | 'organizationMember' | 'teamMember' | null

const messageFromError = (error: any, fallback: string) =>
    error?.response?.data?.message || error?.message || fallback

export default function TeamsHomeScreen() {
    const auth = useContext(AuthContext)
    const activeRole = auth?.activeRole ?? 'anonymous'
    const queryClient = useQueryClient()

    const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(null)
    const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null)
    const [modal, setModal] = useState<ModalKind>(null)

    const [organizationName, setOrganizationName] = useState('')
    const [organizationSlug, setOrganizationSlug] = useState('')
    const [organizationType, setOrganizationType] = useState('CLUB')
    const [teamName, setTeamName] = useState('')
    const [sportCode, setSportCode] = useState('BASKETBALL')
    const [ageGroup, setAgeGroup] = useState('')
    const [genderCategory, setGenderCategory] = useState('')
    const [memberUserId, setMemberUserId] = useState('')
    const [organizationMemberRole, setOrganizationMemberRole] =
        useState<OrganizationMembershipRole>('MEMBER')
    const [teamMemberRole, setTeamMemberRole] = useState<TeamMembershipRole>('PLAYER')

    const organizationsQuery = useQuery({
        queryKey: ['organizations', 'mine'],
        queryFn: getMyOrganizations,
        retry: 1,
    })
    const myTeamsQuery = useQuery({
        queryKey: ['teams', 'mine'],
        queryFn: getMyTeams,
        retry: 1,
    })

    const organizations = organizationsQuery.data ?? []
    const selectedOrganization = organizations.find(item => item.id === selectedOrganizationId) ?? null

    useEffect(() => {
        if (organizations.length === 0) {
            setSelectedOrganizationId(null)
            return
        }
        if (!selectedOrganizationId || !organizations.some(item => item.id === selectedOrganizationId)) {
            setSelectedOrganizationId(organizations[0].id)
        }
    }, [organizations, selectedOrganizationId])

    const organizationTeamsQuery = useQuery({
        queryKey: ['organizations', selectedOrganizationId, 'teams'],
        queryFn: () => getOrganizationTeams(selectedOrganizationId as string),
        enabled: !!selectedOrganizationId,
        retry: 1,
    })

    const teamMembersQuery = useQuery({
        queryKey: ['teams', selectedTeamId, 'members'],
        queryFn: () => getTeamMembers(selectedTeamId as string),
        enabled: !!selectedTeamId,
        retry: 1,
    })

    const canCreateOrganization = activeRole === 'TRAINER' || activeRole === 'ADMIN'
    const canManageOrganization = activeRole === 'ADMIN' ||
        selectedOrganization?.membershipRole === 'OWNER' ||
        selectedOrganization?.membershipRole === 'ADMIN'
    const selectedTeam = [
        ...(organizationTeamsQuery.data ?? []),
        ...(myTeamsQuery.data ?? []),
    ].find(team => team.id === selectedTeamId)
    const canManageSelectedTeam = activeRole === 'ADMIN' || (
        !!selectedTeam?.organizationId &&
        selectedTeam.organizationId === selectedOrganizationId &&
        canManageOrganization
    )

    const closeModal = () => {
        setModal(null)
        setMemberUserId('')
    }

    const refreshAll = async () => {
        await Promise.all([
            organizationsQuery.refetch(),
            myTeamsQuery.refetch(),
            selectedOrganizationId ? organizationTeamsQuery.refetch() : Promise.resolve(),
            selectedTeamId ? teamMembersQuery.refetch() : Promise.resolve(),
        ])
    }

    const createOrganizationMutation = useMutation({
        mutationFn: createOrganization,
        onSuccess: async organization => {
            await queryClient.invalidateQueries({ queryKey: ['organizations', 'mine'] })
            setSelectedOrganizationId(organization.id)
            setOrganizationName('')
            setOrganizationSlug('')
            closeModal()
            Alert.alert('Organizzazione creata', 'Ora puoi creare la prima squadra o aggiungere membri.')
        },
        onError: error => Alert.alert('Errore', messageFromError(error, 'Impossibile creare l’organizzazione.')),
    })

    const addOrganizationMemberMutation = useMutation({
        mutationFn: (input: { organizationId: string; userId: string; role: OrganizationMembershipRole }) =>
            addOrganizationMember(input.organizationId, input.userId, input.role),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['organizations', 'mine'] })
            closeModal()
            Alert.alert('Membro aggiunto', 'L’appartenenza all’organizzazione è stata registrata.')
        },
        onError: error => Alert.alert('Errore', messageFromError(error, 'Impossibile aggiungere il membro.')),
    })

    const createTeamMutation = useMutation({
        mutationFn: (input: {
            organizationId: string
            name: string
            sportCode: string
            ageGroup?: string
            genderCategory?: string
        }) => createOrganizationTeam(input.organizationId, {
            name: input.name,
            sportCode: input.sportCode,
            ageGroup: input.ageGroup,
            genderCategory: input.genderCategory,
        }),
        onSuccess: async team => {
            await queryClient.invalidateQueries({ queryKey: ['organizations', selectedOrganizationId, 'teams'] })
            await queryClient.invalidateQueries({ queryKey: ['teams', 'mine'] })
            setTeamName('')
            setAgeGroup('')
            setGenderCategory('')
            setSelectedTeamId(team.id)
            closeModal()
            Alert.alert('Squadra creata', 'La squadra è stata associata all’organizzazione.')
        },
        onError: error => Alert.alert('Errore', messageFromError(error, 'Impossibile creare la squadra.')),
    })

    const addTeamMemberMutation = useMutation({
        mutationFn: (input: { teamId: string; userId: string; role: TeamMembershipRole }) =>
            addTeamMember(input.teamId, input.userId, input.role),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['teams', selectedTeamId, 'members'] })
            await queryClient.invalidateQueries({ queryKey: ['teams', 'mine'] })
            closeModal()
            Alert.alert('Membro aggiunto', 'L’utente è stato aggiunto alla squadra.')
        },
        onError: error => Alert.alert('Errore', messageFromError(error, 'Impossibile aggiungere il membro. Verifica che appartenga già all’organizzazione.')),
    })

    const isBusy =
        organizationsQuery.isLoading ||
        myTeamsQuery.isLoading ||
        organizationTeamsQuery.isLoading

    const hasLoadError =
        organizationsQuery.isError ||
        myTeamsQuery.isError ||
        (!!selectedOrganizationId && organizationTeamsQuery.isError)

    const submitOrganization = () => {
        if (!organizationName.trim()) {
            Alert.alert('Campo obbligatorio', 'Inserisci il nome dell’organizzazione.')
            return
        }
        createOrganizationMutation.mutate({
            name: organizationName.trim(),
            slug: organizationSlug.trim() || undefined,
            organizationType: organizationType.trim().toUpperCase() as any,
        })
    }

    const submitTeam = () => {
        if (!selectedOrganizationId || !teamName.trim() || !sportCode.trim()) {
            Alert.alert('Dati mancanti', 'Seleziona un’organizzazione e inserisci nome e codice sport.')
            return
        }
        createTeamMutation.mutate({
            organizationId: selectedOrganizationId,
            name: teamName.trim(),
            sportCode: sportCode.trim().toUpperCase(),
            ageGroup: ageGroup.trim() || undefined,
            genderCategory: genderCategory.trim() || undefined,
        })
    }

    const submitOrganizationMember = () => {
        if (!selectedOrganizationId || !memberUserId.trim()) {
            Alert.alert('Dati mancanti', 'Inserisci l’ID account dell’utente.')
            return
        }
        addOrganizationMemberMutation.mutate({
            organizationId: selectedOrganizationId,
            userId: memberUserId.trim(),
            role: organizationMemberRole,
        })
    }

    const submitTeamMember = () => {
        if (!selectedTeamId || !memberUserId.trim()) {
            Alert.alert('Dati mancanti', 'Seleziona una squadra e inserisci l’ID account.')
            return
        }
        addTeamMemberMutation.mutate({
            teamId: selectedTeamId,
            userId: memberUserId.trim(),
            role: teamMemberRole,
        })
    }

    const mutationBusy =
        createOrganizationMutation.isPending ||
        addOrganizationMemberMutation.isPending ||
        createTeamMutation.isPending ||
        addTeamMemberMutation.isPending

    const renderModal = () => {
        if (!modal) return null
        const title =
            modal === 'organization' ? 'Nuova organizzazione' :
            modal === 'team' ? 'Nuova squadra' :
            modal === 'organizationMember' ? 'Aggiungi membro' : 'Aggiungi membro alla squadra'

        return (
            <Modal visible transparent animationType="slide" onRequestClose={closeModal}>
                <View style={styles.modalBackdrop}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>{title}</Text>
                        <ScrollView keyboardShouldPersistTaps="handled">
                            {modal === 'organization' ? (
                                <>
                                    <TextInput style={styles.input} placeholder="Nome organizzazione" placeholderTextColor="#94A3B8" value={organizationName} onChangeText={setOrganizationName} />
                                    <TextInput style={styles.input} placeholder="Slug (opzionale)" placeholderTextColor="#94A3B8" value={organizationSlug} onChangeText={setOrganizationSlug} autoCapitalize="none" />
                                    <TextInput style={styles.input} placeholder="Tipo: CLUB, ACADEMY, SCHOOL..." placeholderTextColor="#94A3B8" value={organizationType} onChangeText={setOrganizationType} autoCapitalize="characters" />
                                </>
                            ) : null}
                            {modal === 'team' ? (
                                <>
                                    <TextInput style={styles.input} placeholder="Nome squadra" placeholderTextColor="#94A3B8" value={teamName} onChangeText={setTeamName} />
                                    <TextInput style={styles.input} placeholder="Codice sport (BASKETBALL)" placeholderTextColor="#94A3B8" value={sportCode} onChangeText={setSportCode} autoCapitalize="characters" />
                                    <TextInput style={styles.input} placeholder="Categoria / fascia d’età (opzionale)" placeholderTextColor="#94A3B8" value={ageGroup} onChangeText={setAgeGroup} />
                                    <TextInput style={styles.input} placeholder="Categoria genere (opzionale)" placeholderTextColor="#94A3B8" value={genderCategory} onChangeText={setGenderCategory} />
                                </>
                            ) : null}
                            {modal === 'organizationMember' || modal === 'teamMember' ? (
                                <>
                                    <Text style={styles.fieldLabel}>ID account da aggiungere</Text>
                                    <TextInput style={styles.input} placeholder="UUID utente" placeholderTextColor="#94A3B8" value={memberUserId} onChangeText={setMemberUserId} autoCapitalize="none" />
                                    {modal === 'organizationMember' ? (
                                        <View style={styles.roleRow}>
                                            {(['MEMBER', 'PLAYER', 'TRAINER', 'ADMIN'] as OrganizationMembershipRole[]).map(role => (
                                                <TouchableOpacity key={role} style={[styles.roleChip, organizationMemberRole === role && styles.roleChipActive]} onPress={() => setOrganizationMemberRole(role)}>
                                                    <Text style={[styles.roleChipText, organizationMemberRole === role && styles.roleChipTextActive]}>{role}</Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    ) : (
                                        <View style={styles.roleRow}>
                                            {(['PLAYER', 'TRAINER'] as TeamMembershipRole[]).map(role => (
                                                <TouchableOpacity key={role} style={[styles.roleChip, teamMemberRole === role && styles.roleChipActive]} onPress={() => setTeamMemberRole(role)}>
                                                    <Text style={[styles.roleChipText, teamMemberRole === role && styles.roleChipTextActive]}>{role}</Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    )}
                                </>
                            ) : null}
                        </ScrollView>
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.secondaryButton} onPress={closeModal} disabled={mutationBusy}>
                                <Text style={styles.secondaryButtonText}>Annulla</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.primaryButton, mutationBusy && styles.disabledButton]}
                                disabled={mutationBusy}
                                onPress={
                                    modal === 'organization' ? submitOrganization :
                                    modal === 'team' ? submitTeam :
                                    modal === 'organizationMember' ? submitOrganizationMember : submitTeamMember
                                }
                            >
                                {mutationBusy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>Conferma</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        )
    }

    if (!auth) return null
    if (isBusy && organizations.length === 0 && (myTeamsQuery.data ?? []).length === 0) {
        return <View style={styles.center}><ActivityIndicator size="large" color="#F97316" /></View>
    }

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={organizationsQuery.isFetching || myTeamsQuery.isFetching || organizationTeamsQuery.isFetching} onRefresh={refreshAll} tintColor="#F97316" />}
            >
                <Text style={styles.title}>Organizzazioni e squadre</Text>
                <Text style={styles.subtitle}>Gestisci le appartenenze e le squadre collegate agli sport.</Text>

                {hasLoadError ? (
                    <View style={styles.errorCard}>
                        <Text style={styles.errorText}>Non è stato possibile caricare tutti i dati.</Text>
                        <TouchableOpacity onPress={refreshAll}><Text style={styles.linkText}>Riprova</Text></TouchableOpacity>
                    </View>
                ) : null}

                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Le mie organizzazioni</Text>
                    {canCreateOrganization ? (
                        <TouchableOpacity style={styles.smallButton} onPress={() => setModal('organization')}>
                            <Text style={styles.smallButtonText}>+ Crea</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>

                {organizations.length === 0 ? (
                    <View style={styles.emptyCard}>
                        <Text style={styles.emptyTitle}>Nessuna organizzazione</Text>
                        <Text style={styles.emptyText}>
                            {canCreateOrganization ? 'Crea la tua organizzazione per iniziare a gestire le squadre.' : 'Non risulti ancora membro di un’organizzazione.'}
                        </Text>
                    </View>
                ) : (
                    <View style={styles.chipList}>
                        {organizations.map(organization => (
                            <TouchableOpacity
                                key={organization.id}
                                style={[styles.organizationChip, selectedOrganizationId === organization.id && styles.organizationChipActive]}
                                onPress={() => { setSelectedOrganizationId(organization.id); setSelectedTeamId(null) }}
                            >
                                <Text style={[styles.organizationChipTitle, selectedOrganizationId === organization.id && styles.organizationChipTitleActive]}>{organization.name}</Text>
                                <Text style={[styles.organizationChipRole, selectedOrganizationId === organization.id && styles.organizationChipTitleActive]}>{organization.membershipRole ?? 'MEMBER'}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                {selectedOrganization ? (
                    <>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Squadre di {selectedOrganization.name}</Text>
                            {canManageOrganization ? (
                                <View style={styles.actionRow}>
                                    <TouchableOpacity style={styles.smallButton} onPress={() => setModal('organizationMember')}>
                                        <Text style={styles.smallButtonText}>+ Membro</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={styles.smallButton} onPress={() => setModal('team')}>
                                        <Text style={styles.smallButtonText}>+ Squadra</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : null}
                        </View>

                        {(organizationTeamsQuery.data ?? []).length === 0 ? (
                            <View style={styles.emptyCard}>
                                <Text style={styles.emptyText}>Nessuna squadra attiva in questa organizzazione.</Text>
                            </View>
                        ) : (
                            (organizationTeamsQuery.data ?? []).map(team => (
                                <TeamCard
                                    key={team.id}
                                    team={team}
                                    selected={selectedTeamId === team.id}
                                    onPress={() => setSelectedTeamId(selectedTeamId === team.id ? null : team.id)}
                                />
                            ))
                        )}
                    </>
                ) : null}

                <Text style={[styles.sectionTitle, styles.standaloneTitle]}>Le mie squadre</Text>
                {(myTeamsQuery.data ?? []).length === 0 ? (
                    <View style={styles.emptyCard}><Text style={styles.emptyText}>Non hai ancora una membership di squadra.</Text></View>
                ) : (
                    (myTeamsQuery.data ?? []).map(team => (
                        <TeamCard
                            key={'mine-' + team.id}
                            team={team}
                            selected={selectedTeamId === team.id}
                            onPress={() => setSelectedTeamId(selectedTeamId === team.id ? null : team.id)}
                        />
                    ))
                )}

                {selectedTeamId ? (
                    <View style={styles.membersCard}>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Membri squadra</Text>
                            {canManageSelectedTeam ? (
                                <TouchableOpacity style={styles.smallButton} onPress={() => setModal('teamMember')}>
                                    <Text style={styles.smallButtonText}>+ Aggiungi</Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>
                        {teamMembersQuery.isLoading ? <ActivityIndicator color="#F97316" /> : null}
                        {teamMembersQuery.isError ? <Text style={styles.errorText}>Non hai i permessi per visualizzare i membri o si è verificato un errore.</Text> : null}
                        {(teamMembersQuery.data ?? []).map((member: TeamMember) => (
                            <View key={member.id} style={styles.memberRow}>
                                <View style={styles.memberAvatar}><Text style={styles.memberAvatarText}>{(member.displayName || member.username || '?').slice(0, 1).toUpperCase()}</Text></View>
                                <View style={styles.memberInfo}>
                                    <Text style={styles.memberName}>{member.displayName || member.username || member.userId}</Text>
                                    <Text style={styles.memberRole}>{member.membershipRole}</Text>
                                </View>
                            </View>
                        ))}
                        {!teamMembersQuery.isLoading && !teamMembersQuery.isError && (teamMembersQuery.data ?? []).length === 0 ? (
                            <Text style={styles.emptyText}>Nessun membro attivo.</Text>
                        ) : null}
                    </View>
                ) : null}
            </ScrollView>
            {renderModal()}
        </View>
    )
}

function TeamCard({ team, selected, onPress }: {
    team: OrganizationTeam
    selected: boolean
    onPress: () => void
}) {
    return (
        <TouchableOpacity style={[styles.teamCard, selected && styles.teamCardSelected]} onPress={onPress}>
            <View style={styles.teamCardHeader}>
                <Text style={styles.teamName}>{team.name}</Text>
                <Text style={styles.teamStatus}>{team.status}</Text>
            </View>
            <Text style={styles.teamMeta}>{team.sportName || team.sportCode}{team.ageGroup ? ' · ' + team.ageGroup : ''}</Text>
            {team.genderCategory ? <Text style={styles.teamMeta}>{team.genderCategory}</Text> : null}
            <Text style={styles.teamAction}>{selected ? 'Nascondi membri' : 'Visualizza membri'}</Text>
        </TouchableOpacity>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F172A' },
    content: { padding: 20, paddingBottom: 36 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F172A' },
    title: { color: '#FFFFFF', fontSize: 26, fontWeight: '700', marginBottom: 6 },
    subtitle: { color: '#94A3B8', fontSize: 13, marginBottom: 24 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, marginBottom: 12, gap: 8 },
    sectionTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', flexShrink: 1 },
    standaloneTitle: { marginTop: 26, marginBottom: 12 },
    smallButton: { backgroundColor: '#F97316', borderRadius: 8, paddingHorizontal: 11, paddingVertical: 8 },
    smallButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    actionRow: { flexDirection: 'row', gap: 7 },
    chipList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    organizationChip: { backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155', borderRadius: 10, padding: 12, minWidth: '46%' },
    organizationChipActive: { borderColor: '#F97316', backgroundColor: '#312E2B' },
    organizationChipTitle: { color: '#E2E8F0', fontSize: 14, fontWeight: '700' },
    organizationChipTitleActive: { color: '#FFFFFF' },
    organizationChipRole: { color: '#94A3B8', fontSize: 11, marginTop: 4 },
    emptyCard: { backgroundColor: '#1E293B', borderRadius: 12, padding: 18, marginBottom: 8 },
    emptyTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginBottom: 6 },
    emptyText: { color: '#94A3B8', fontSize: 13, lineHeight: 19 },
    teamCard: { backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155', borderRadius: 12, padding: 16, marginBottom: 10 },
    teamCardSelected: { borderColor: '#F97316' },
    teamCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
    teamName: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', flexShrink: 1 },
    teamStatus: { color: '#F97316', fontSize: 10, fontWeight: '700' },
    teamMeta: { color: '#94A3B8', fontSize: 12, marginTop: 6 },
    teamAction: { color: '#F97316', fontSize: 11, marginTop: 10, fontWeight: '600' },
    membersCard: { backgroundColor: '#1E293B', borderRadius: 12, padding: 14, marginTop: 18 },
    memberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#334155' },
    memberAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#334155', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
    memberAvatarText: { color: '#FFFFFF', fontWeight: '700' },
    memberInfo: { flex: 1 },
    memberName: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
    memberRole: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
    errorCard: { backgroundColor: '#451A1A', borderRadius: 10, padding: 14, marginBottom: 10 },
    errorText: { color: '#FCA5A5', fontSize: 12, marginBottom: 6 },
    linkText: { color: '#FDBA74', fontWeight: '700' },
    modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 20 },
    modalCard: { backgroundColor: '#1E293B', borderRadius: 16, padding: 18, maxHeight: '85%' },
    modalTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', marginBottom: 16 },
    fieldLabel: { color: '#CBD5E1', fontSize: 12, marginBottom: 8 },
    input: { backgroundColor: '#0F172A', color: '#FFFFFF', borderWidth: 1, borderColor: '#475569', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 11, fontSize: 14 },
    roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4, marginBottom: 8 },
    roleChip: { borderWidth: 1, borderColor: '#475569', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7 },
    roleChipActive: { borderColor: '#F97316', backgroundColor: '#7C2D12' },
    roleChipText: { color: '#CBD5E1', fontSize: 11 },
    roleChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
    secondaryButton: { borderWidth: 1, borderColor: '#64748B', borderRadius: 9, paddingHorizontal: 14, paddingVertical: 10 },
    secondaryButtonText: { color: '#E2E8F0', fontWeight: '600' },
    primaryButton: { backgroundColor: '#F97316', borderRadius: 9, paddingHorizontal: 18, paddingVertical: 10, minWidth: 92, alignItems: 'center' },
    primaryButtonText: { color: '#FFFFFF', fontWeight: '700' },
    disabledButton: { opacity: 0.6 },
})
