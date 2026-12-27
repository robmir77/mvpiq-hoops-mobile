import React, { useContext, useEffect, useState } from 'react'
import { useRoute } from '@react-navigation/native'
import * as ImagePicker from 'expo-image-picker'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Picker } from '@react-native-picker/picker'
import {
    ActivityIndicator,
    Image,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Switch,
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
    getTeamProfile,
    updateTeamProfile,
    uploadTeamLogo,
    getOrganizationTeams,
    getOrganizationMembers,
    getTeamMembers,
    getTeamMatches,
    createTeamMatch,
    updateTeamMatch,
    cancelTeamMatch,
    updateTeamMember,
    removeTeamMember,
    Organization,
    OrganizationMembershipRole,
    OrganizationTeam,
    TeamMember,
    TeamMatch,
    TeamMembershipRole,
    UserSearchResult,
    searchUsers,
} from '../api/organizationTeams.api'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { colors } from '@/shared/theme/colors'
import { canConfirmTeamMatchReportForActiveRole, canManageOrganizationForActiveRole, canManageTeamForActiveRole } from '../utils/teamPermissions'
import TeamMatchCallupPanel from './TeamMatchCallupPanel'
import TeamMatchReportPanel from './TeamMatchReportPanel'

type ModalKind = 'organization' | 'team' | 'organizationMember' | 'teamMember' | 'editTeamMember' | 'editTeamProfile' | 'match' | 'editMatch' | null

const messageFromError = (error: any, fallback: string) =>
    error?.response?.data?.message || error?.message || fallback

export default function TeamsHomeScreen() {
    const route = useRoute<any>()
    const routeParams = route.params ?? {}
    const auth = useContext(AuthContext)
    const activeRole = auth?.activeRole ?? 'anonymous'
    const currentUserId = auth?.user?.id
    const queryClient = useQueryClient()
    const { showSuccess, showError, showInfo, showWarning } = useGlobalAlert()

    const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(null)
    const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null)
    const [initialReportMatchId, setInitialReportMatchId] = useState<string | null>(null)
    const [initialCallupMatchId, setInitialCallupMatchId] = useState<string | null>(null)
    useEffect(() => {
        if (typeof routeParams.teamId === 'string') setSelectedTeamId(routeParams.teamId)
        if (typeof routeParams.matchId === 'string') {
            if (routeParams.focus === 'callup') {
                setInitialCallupMatchId(routeParams.matchId)
                setInitialReportMatchId(null)
            } else {
                setInitialReportMatchId(routeParams.matchId)
                setInitialCallupMatchId(null)
            }
        }
    }, [routeParams.openKey, routeParams.notificationId, routeParams.teamId, routeParams.matchId, routeParams.focus])
    const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
    const [editingMatch, setEditingMatch] = useState<TeamMatch | null>(null)
    const [modal, setModal] = useState<ModalKind>(null)

    const [organizationName, setOrganizationName] = useState('')
    const [organizationSlug, setOrganizationSlug] = useState('')
    const [organizationType, setOrganizationType] = useState('CLUB')
    const [teamName, setTeamName] = useState('')
    const [teamEditName, setTeamEditName] = useState('')
    const [teamEditAgeGroup, setTeamEditAgeGroup] = useState('')
    const [teamEditGenderCategory, setTeamEditGenderCategory] = useState('')
    const [teamEditPrimaryColor, setTeamEditPrimaryColor] = useState<string>(colors.primary)
    const [teamEditSecondaryColor, setTeamEditSecondaryColor] = useState<string>(colors.background)
    const [teamEditPubliclyDiscoverable, setTeamEditPubliclyDiscoverable] = useState(false)
    const [sportCode, setSportCode] = useState('BASKETBALL')
    const [ageGroup, setAgeGroup] = useState('')
    const [genderCategory, setGenderCategory] = useState('')
    const [primaryColor, setPrimaryColor] = useState('#FF8C00')
    const [secondaryColor, setSecondaryColor] = useState('#0B0F1A')
    const [jerseyNumber, setJerseyNumber] = useState('')
    const [memberSearch, setMemberSearch] = useState('')
    const [selectedMember, setSelectedMember] = useState<UserSearchResult | null>(null)
    const [editingMember, setEditingMember] = useState<TeamMember | null>(null)
    const [organizationMemberRole, setOrganizationMemberRole] =
        useState<OrganizationMembershipRole>('MEMBER')
    const [teamMemberRole, setTeamMemberRole] = useState<TeamMembershipRole>('PLAYER')
    const [matchOpponent, setMatchOpponent] = useState('')
    const [matchDateValue, setMatchDateValue] = useState(() => new Date())
    const [matchHour, setMatchHour] = useState(String(new Date().getHours()))
    const [matchMinute, setMatchMinute] = useState(String(new Date().getMinutes()))
    const [showMatchDatePicker, setShowMatchDatePicker] = useState(false)
    const [matchVenue, setMatchVenue] = useState('')
    const [matchCompetition, setMatchCompetition] = useState('')
    const [matchHomeAway, setMatchHomeAway] = useState<'HOME' | 'AWAY' | 'NEUTRAL'>('HOME')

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

    const memberSearchQuery = useQuery({
        queryKey: ['users', 'search', modal, selectedOrganizationId, memberSearch.trim()],
        queryFn: async () => {
            if (modal === 'teamMember' && selectedOrganizationId) {
                const members = await getOrganizationMembers(selectedOrganizationId)
                const query = memberSearch.trim().toLowerCase()
                return members
                    .filter(member => member.status === 'ACTIVE')
                    .filter(member =>
                        !query ||
                        (member.displayName ?? '').toLowerCase().includes(query) ||
                        (member.username ?? '').toLowerCase().includes(query)
                    )
                    .map(member => ({
                        id: member.userId,
                        username: member.username ?? '',
                        displayName: member.displayName ?? member.username ?? 'Utente',
                        avatarUrl: member.avatarUrl ?? null,
                    }))
            }
            return searchUsers(memberSearch.trim())
        },
        enabled: modal === 'organizationMember' ? memberSearch.trim().length >= 2 : modal === 'teamMember' && !!selectedOrganizationId,
        staleTime: 30_000,
        retry: false,
    })

    const selectedTeamProfileQuery = useQuery({
        queryKey: ['teams', selectedTeamId, 'profile'],
        queryFn: () => getTeamProfile(selectedTeamId as string),
        enabled: !!selectedTeamId,
        retry: 1,
    })
    useEffect(() => {
        const organizationId = selectedTeamProfileQuery.data?.organizationId
        if (organizationId && organizations.some(item => item.id === organizationId)) {
            setSelectedOrganizationId(organizationId)
        }
    }, [selectedTeamProfileQuery.data?.organizationId, organizations])

    const calendarMonthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1)
    const calendarMonthEnd = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0, 23, 59, 59, 999)
    const teamMatchesQuery = useQuery({
        queryKey: ['teams', selectedTeamId, 'matches', calendarMonth.getFullYear(), calendarMonth.getMonth()],
        queryFn: () => getTeamMatches(selectedTeamId as string, calendarMonthStart.toISOString(), calendarMonthEnd.toISOString()),
        enabled: !!selectedTeamId,
        retry: 1,
    })
    const initialTeamMatchId = initialReportMatchId ?? initialCallupMatchId
    const notificationMatchLookupQuery = useQuery({
        queryKey: ['teams', selectedTeamId, 'notification-match-lookup', initialTeamMatchId],
        queryFn: () => getTeamMatches(selectedTeamId as string),
        enabled: !!selectedTeamId && !!initialTeamMatchId,
        retry: false,
    })
    useEffect(() => {
        const targetMatch = notificationMatchLookupQuery.data?.find(match => match.id === initialTeamMatchId)
        if (!targetMatch) return
        const startsAt = new Date(targetMatch.startsAt)
        if (!Number.isNaN(startsAt.getTime())) {
            setCalendarMonth(new Date(startsAt.getFullYear(), startsAt.getMonth(), 1))
        }
    }, [initialTeamMatchId, notificationMatchLookupQuery.data])

    const teamMembersQuery = useQuery({
        queryKey: ['teams', selectedTeamId, 'members'],
        queryFn: () => getTeamMembers(selectedTeamId as string),
        enabled: !!selectedTeamId,
        retry: 1,
    })

    const canCreateOrganization = activeRole === 'TRAINER' || activeRole === 'ADMIN'
    const canManageOrganization = canManageOrganizationForActiveRole(activeRole, selectedOrganization?.membershipRole)
    const selectedTeam = [
        ...(organizationTeamsQuery.data ?? []),
        ...(myTeamsQuery.data ?? []),
        ...(selectedTeamProfileQuery.data ? [selectedTeamProfileQuery.data] : []),
    ].find(team => team.id === selectedTeamId)
    const canManageSelectedTeam = canManageTeamForActiveRole(
        activeRole,
        selectedTeam?.organizationId === selectedOrganizationId ? selectedOrganization?.membershipRole : undefined,
        (teamMembersQuery.data ?? []).some(member =>
            member.userId === currentUserId && member.membershipRole === 'TRAINER' && member.status === 'ACTIVE'
        )
    )
    const canConfirmSelectedTeamReport = canConfirmTeamMatchReportForActiveRole(
        activeRole,
        selectedTeam?.organizationId === selectedOrganizationId ? selectedOrganization?.membershipRole : undefined
    )

    const closeModal = () => {
        setModal(null)
        setMemberSearch('')
        setSelectedMember(null)
        setEditingMember(null)
        setJerseyNumber('')
        setMatchOpponent('')
        setShowMatchDatePicker(false)
        setMatchVenue('')
        setMatchCompetition('')
        setMatchHomeAway('HOME')
        setEditingMatch(null)
    }

    const refreshAll = async () => {
        await Promise.all([
            organizationsQuery.refetch(),
            myTeamsQuery.refetch(),
            selectedOrganizationId ? organizationTeamsQuery.refetch() : Promise.resolve(),
            selectedTeamId ? teamMembersQuery.refetch() : Promise.resolve(),
            selectedTeamId ? teamMatchesQuery.refetch() : Promise.resolve(),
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
            showSuccess('Organizzazione creata', 'Ottimo! Ora puoi creare la prima squadra o invitare i membri.')
        },
        onError: error => showError('Creazione non riuscita', messageFromError(error, 'Non è stato possibile creare l’organizzazione. Riprova.')),
    })

    const addOrganizationMemberMutation = useMutation({
        mutationFn: (input: { organizationId: string; userId: string; role: OrganizationMembershipRole }) =>
            addOrganizationMember(input.organizationId, input.userId, input.role),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['organizations', 'mine'] })
            closeModal()
            showSuccess('Membro aggiunto', 'La persona ora fa parte dell’organizzazione.')
        },
        onError: error => showError('Aggiunta non riuscita', messageFromError(error, 'Non è stato possibile aggiungere la persona. Riprova.')),
    })

    const createTeamMutation = useMutation({
        mutationFn: (input: {
            organizationId: string
            name: string
            sportCode: string
            ageGroup?: string
            genderCategory?: string
            primaryColor: string
            secondaryColor: string
        }) => createOrganizationTeam(input.organizationId, {
            name: input.name,
            sportCode: input.sportCode,
            ageGroup: input.ageGroup,
            genderCategory: input.genderCategory,
            primaryColor: input.primaryColor,
            secondaryColor: input.secondaryColor,
        }),
        onSuccess: async team => {
            await queryClient.invalidateQueries({ queryKey: ['organizations', selectedOrganizationId, 'teams'] })
            await queryClient.invalidateQueries({ queryKey: ['teams', 'mine'] })
            setTeamName('')
            setAgeGroup('')
            setGenderCategory('')
            setPrimaryColor(colors.primary)
            setSecondaryColor(colors.background)
            setSelectedTeamId(team.id)
            closeModal()
            showSuccess('Squadra creata', 'La squadra è pronta. Puoi selezionarla per visualizzare e gestire i membri.')
        },
        onError: error => showError('Creazione non riuscita', messageFromError(error, 'Non è stato possibile creare la squadra. Riprova.')),
    })

    const addTeamMemberMutation = useMutation({
        mutationFn: (input: { teamId: string; userId: string; role: TeamMembershipRole; jerseyNumber?: number }) =>
            addTeamMember(input.teamId, input.userId, input.role, input.jerseyNumber),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['teams', selectedTeamId, 'members'] })
            await queryClient.invalidateQueries({ queryKey: ['teams', 'mine'] })
            closeModal()
            showSuccess('Giocatore aggiunto', 'La persona è stata aggiunta alla squadra.')
        },
        onError: error => showError('Aggiunta non riuscita', messageFromError(error, 'Per aggiungere una persona alla squadra, deve prima appartenere all’organizzazione.')),
    })

    const updateTeamMemberMutation = useMutation({
        mutationFn: (input: { teamId: string; membershipId: string; role: TeamMembershipRole; jerseyNumber?: number }) =>
            updateTeamMember(input.teamId, input.membershipId, input.role, input.jerseyNumber),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['teams', selectedTeamId, 'members'] })
            await queryClient.invalidateQueries({ queryKey: ['teams', 'mine'] })
            closeModal()
            showSuccess('Dati aggiornati', 'Il ruolo e il numero di maglia sono stati aggiornati.')
        },
        onError: error => showError('Modifica non riuscita', messageFromError(error, 'Non è stato possibile aggiornare il membro. Riprova.')),
    })

    const createTeamMatchMutation = useMutation({
        mutationFn: (input: { teamId: string; payload: {
            opponentName: string; startsAt: string; venueName?: string
            competitionName?: string; homeAway: 'HOME' | 'AWAY' | 'NEUTRAL'
        } }) => createTeamMatch(input.teamId, input.payload),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['teams', selectedTeamId, 'matches'] })
            setMatchOpponent('')
            setMatchVenue('')
            setMatchCompetition('')
            setMatchHomeAway('HOME')
            closeModal()
            showSuccess('Partita inserita', 'La partita è stata aggiunta al calendario della squadra.')
        },
        onError: error => showError('Salvataggio non riuscito', messageFromError(error, 'Non è stato possibile inserire la partita. Riprova.')),
    })

    const updateTeamMatchMutation = useMutation({
        mutationFn: (input: { teamId: string; matchId: string; payload: Partial<TeamMatch> }) =>
            updateTeamMatch(input.teamId, input.matchId, input.payload),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['teams', selectedTeamId, 'matches'] })
            closeModal()
            showSuccess('Partita aggiornata', 'Le modifiche sono state salvate nel calendario.')
        },
        onError: error => showError('Modifica non riuscita', messageFromError(error, 'Non è stato possibile aggiornare la partita. Riprova.')),
    })

    const cancelTeamMatchMutation = useMutation({
        mutationFn: (input: { teamId: string; matchId: string }) => cancelTeamMatch(input.teamId, input.matchId),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['teams', selectedTeamId, 'matches'] })
            showSuccess('Partita annullata', 'La partita è stata rimossa dal calendario attivo.')
        },
        onError: error => showError('Operazione non riuscita', messageFromError(error, 'Non è stato possibile annullare la partita.')),
    })

    const updateTeamProfileMutation = useMutation({
        mutationFn: (input: { teamId: string; payload: {
            name: string; ageGroup?: string | null; genderCategory?: string | null
            primaryColor: string; secondaryColor: string; publiclyDiscoverable?: boolean
        } }) => updateTeamProfile(input.teamId, input.payload),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['teams', selectedTeamId, 'profile'] }),
                queryClient.invalidateQueries({ queryKey: ['teams', 'mine'] }),
                queryClient.invalidateQueries({ queryKey: ['organizations', selectedOrganizationId, 'teams'] }),
            ])
            closeModal()
            showSuccess('Squadra aggiornata', 'Le informazioni e i colori della squadra sono stati salvati.')
        },
        onError: error => showError('Modifica non riuscita', messageFromError(error, 'Non è stato possibile aggiornare la squadra.')),
    })

    const uploadTeamLogoMutation = useMutation({
        mutationFn: (input: { teamId: string; asset: { uri: string; fileName?: string | null; mimeType?: string | null } }) =>
            uploadTeamLogo(input.teamId, input.asset),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['teams', selectedTeamId, 'profile'] }),
                queryClient.invalidateQueries({ queryKey: ['teams', 'mine'] }),
                queryClient.invalidateQueries({ queryKey: ['organizations', selectedOrganizationId, 'teams'] }),
            ])
            showSuccess('Immagine aggiornata', 'L’immagine della squadra è stata caricata.')
        },
        onError: error => showError('Caricamento non riuscito', messageFromError(error, 'Non è stato possibile caricare l’immagine.')),
    })

    const removeTeamMemberMutation = useMutation({
        mutationFn: (input: { teamId: string; membershipId: string }) =>
            removeTeamMember(input.teamId, input.membershipId),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['teams', selectedTeamId, 'members'] })
            await queryClient.invalidateQueries({ queryKey: ['teams', 'mine'] })
            showSuccess('Membro rimosso', 'La persona non fa più parte di questa squadra.')
        },
        onError: error => showError('Rimozione non riuscita', messageFromError(error, 'Non è stato possibile rimuovere il membro. Riprova.')),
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
            showInfo('Nome mancante', 'Inserisci il nome dell’organizzazione per continuare.')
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
            showInfo('Dati mancanti', 'Seleziona un’organizzazione e inserisci il nome della squadra.')
            return
        }
        createTeamMutation.mutate({
            organizationId: selectedOrganizationId,
            name: teamName.trim(),
            sportCode: sportCode.trim().toUpperCase(),
            ageGroup: ageGroup.trim() || undefined,
            genderCategory: genderCategory.trim() || undefined,
            primaryColor,
            secondaryColor,
        })
    }

    const submitOrganizationMember = () => {
        if (!selectedOrganizationId || !selectedMember) {
            showInfo('Seleziona una persona', 'Cerca e seleziona la persona da aggiungere.')
            return
        }
        addOrganizationMemberMutation.mutate({
            organizationId: selectedOrganizationId,
            userId: selectedMember.id,
            role: organizationMemberRole,
        })
    }

    const submitTeamMember = () => {
        if (!selectedTeamId || !selectedMember) {
            showInfo('Seleziona una persona', 'Cerca e seleziona la persona da aggiungere alla squadra.')
            return
        }
        const number = jerseyNumber.trim() === '' ? undefined : Number(jerseyNumber)
        if (number !== undefined && (!Number.isInteger(number) || number < 0 || number > 99)) {
            showInfo('Numero non valido', 'Inserisci un numero di maglia da 0 a 99.')
            return
        }
        addTeamMemberMutation.mutate({
            teamId: selectedTeamId,
            userId: selectedMember.id,
            role: teamMemberRole,
            jerseyNumber: teamMemberRole === 'PLAYER' ? number : undefined,
        })
    }

    const startEditingTeamProfile = () => {
        const team = selectedTeamProfileQuery.data ?? selectedTeam
        if (!team) return
        setTeamEditName(team.name)
        setTeamEditAgeGroup(team.ageGroup ?? '')
        setTeamEditGenderCategory(team.genderCategory ?? '')
        setTeamEditPrimaryColor(team.primaryColor || colors.primary)
        setTeamEditSecondaryColor(team.secondaryColor || colors.background)
        setTeamEditPubliclyDiscoverable(team.publiclyDiscoverable === true)
        setModal('editTeamProfile')
    }

    const submitTeamProfileEdit = () => {
        if (!selectedTeamId || !teamEditName.trim()) {
            showInfo('Nome mancante', 'Inserisci il nome della squadra.')
            return
        }
        updateTeamProfileMutation.mutate({
            teamId: selectedTeamId,
            payload: {
                name: teamEditName.trim(),
                ageGroup: teamEditAgeGroup.trim() || null,
                genderCategory: teamEditGenderCategory.trim() || null,
                primaryColor: teamEditPrimaryColor,
                secondaryColor: teamEditSecondaryColor,
                publiclyDiscoverable: teamEditPubliclyDiscoverable,
            },
        })
    }

    const pickTeamLogo = async () => {
        if (!selectedTeamId) return
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (!permission.granted) {
            showInfo('Permesso necessario', 'Consenti l’accesso alle foto per scegliere l’immagine della squadra.')
            return
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'] as any,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
        })
        if (!result.canceled && result.assets?.[0]) {
            const asset = result.assets[0]
            uploadTeamLogoMutation.mutate({
                teamId: selectedTeamId,
                asset: { uri: asset.uri, fileName: asset.fileName, mimeType: asset.mimeType },
            })
        }
    }

    const submitTeamMemberEdit = () => {
        if (!selectedTeamId || !editingMember) return
        const number = jerseyNumber.trim() === '' ? undefined : Number(jerseyNumber)
        if (number !== undefined && (!Number.isInteger(number) || number < 0 || number > 99)) {
            showInfo('Numero non valido', 'Inserisci un numero di maglia da 0 a 99.')
            return
        }
        updateTeamMemberMutation.mutate({
            teamId: selectedTeamId,
            membershipId: editingMember.id,
            role: teamMemberRole,
            jerseyNumber: teamMemberRole === 'PLAYER' ? number : undefined,
        })
    }

    const startEditingMember = (member: TeamMember) => {
        setEditingMember(member)
        setTeamMemberRole(member.membershipRole)
        setJerseyNumber(member.jerseyNumber == null ? '' : String(member.jerseyNumber))
        setModal('editTeamMember')
    }

    const confirmRemoveMember = (member: TeamMember) => {
        showWarning(
            'Rimuovere dalla squadra?',
            (member.displayName || member.username || 'Questo membro') + ' verrà rimosso da questa squadra. Rimarrà nell’organizzazione e il suo account non verrà cancellato.',
            () => {
                if (selectedTeamId) {
                    removeTeamMemberMutation.mutate({ teamId: selectedTeamId, membershipId: member.id })
                }
            }
        )
    }

    const submitTeamMatch = () => {
        if (!selectedTeamId || !matchOpponent.trim()) {
            showInfo('Dati mancanti', 'Inserisci il nome della squadra avversaria.')
            return
        }
        const localDate = new Date(
            matchDateValue.getFullYear(),
            matchDateValue.getMonth(),
            matchDateValue.getDate(),
            Number(matchHour),
            Number(matchMinute),
        )
        if (Number.isNaN(localDate.getTime())) {
            showInfo('Data non valida', 'Seleziona una data e un orario validi.')
            return
        }
        const payload = {
            opponentName: matchOpponent.trim(),
            startsAt: localDate.toISOString(),
            venueName: matchVenue.trim() || undefined,
            competitionName: matchCompetition.trim() || undefined,
            homeAway: matchHomeAway,
        }
        if (modal === 'editMatch' && editingMatch) {
            updateTeamMatchMutation.mutate({ teamId: selectedTeamId, matchId: editingMatch.id, payload })
        } else {
            createTeamMatchMutation.mutate({ teamId: selectedTeamId, payload })
        }
    }

    const openNewMatch = () => {
        const now = new Date()
        setEditingMatch(null)
        setMatchDateValue(now)
        setMatchHour(String(now.getHours()))
        setMatchMinute(String(now.getMinutes()))
        setMatchOpponent('')
        setMatchVenue('')
        setMatchCompetition('')
        setMatchHomeAway('HOME')
        setModal('match')
    }

    const startEditingMatch = (match: TeamMatch) => {
        const date = new Date(match.startsAt)
        setEditingMatch(match)
        setMatchOpponent(match.opponentName)
        setMatchDateValue(date)
        setMatchHour(String(date.getHours()))
        setMatchMinute(String(date.getMinutes()))
        setMatchVenue(match.venueName ?? '')
        setMatchCompetition(match.competitionName ?? '')
        setMatchHomeAway(match.homeAway)
        setModal('editMatch')
    }

    const changeCalendarMonth = (offset: number) => {
        setCalendarMonth(current => new Date(current.getFullYear(), current.getMonth() + offset, 1))
    }

    const confirmCancelMatch = (match: TeamMatch) => {
        showWarning('Annullare la partita?', 'La partita resterà nello storico con stato Annullata.', () => {
            if (selectedTeamId) cancelTeamMatchMutation.mutate({ teamId: selectedTeamId, matchId: match.id })
        })
    }

    const mutationBusy =
        createOrganizationMutation.isPending ||
        addOrganizationMemberMutation.isPending ||
        createTeamMutation.isPending ||
        addTeamMemberMutation.isPending ||
        updateTeamMemberMutation.isPending ||
        removeTeamMemberMutation.isPending ||
        updateTeamProfileMutation.isPending ||
        uploadTeamLogoMutation.isPending ||
        createTeamMatchMutation.isPending ||
        cancelTeamMatchMutation.isPending ||
        updateTeamMatchMutation.isPending

    const renderModal = () => {
        if (!modal) return null
        const title =
            modal === 'organization' ? 'Nuova organizzazione' :
            modal === 'team' ? 'Nuova squadra' :
            modal === 'organizationMember' ? 'Aggiungi membro' :
            modal === 'editTeamMember' ? 'Modifica membro della squadra' :
            modal === 'editTeamProfile' ? 'Profilo squadra' : modal === 'editMatch' ? 'Modifica partita' : modal === 'match' ? 'Nuova partita' : 'Aggiungi membro alla squadra'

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
                                    <Text style={styles.colorLabel}>Colore principale</Text>
                                    <View style={styles.colorRow}>
                                        {['#FF8C00', '#E53935', '#1565C0', '#2E7D32', '#6A1B9A', '#F5F5F5'].map(color => (
                                            <TouchableOpacity key={'create-primary-' + color} onPress={() => setPrimaryColor(color)} style={[styles.colorSwatch, { backgroundColor: color }, primaryColor === color && styles.colorSwatchSelected]} accessibilityRole="radio" accessibilityLabel={`Colore principale ${color}`} accessibilityState={{ selected: primaryColor === color }} />
                                        ))}
                                    </View>
                                    <Text style={styles.colorLabel}>Colore secondario</Text>
                                    <View style={styles.colorRow}>
                                        {['#0B0F1A', '#FFFFFF', '#212121', '#263238', '#37474F', '#455A64'].map(color => (
                                            <TouchableOpacity key={'create-secondary-' + color} onPress={() => setSecondaryColor(color)} style={[styles.colorSwatch, { backgroundColor: color }, secondaryColor === color && styles.colorSwatchSelected]} accessibilityRole="radio" accessibilityLabel={`Colore secondario ${color}`} accessibilityState={{ selected: secondaryColor === color }} />
                                        ))}
                                    </View>
                                    <View style={[styles.teamPreview, { borderColor: primaryColor, backgroundColor: secondaryColor }]}>
                                        <View style={[styles.previewDot, { backgroundColor: primaryColor }]} />
                                        <View><Text style={styles.previewTitle}>{teamName || 'Nome squadra'}</Text><Text style={styles.previewSubtitle}>Anteprima colori sociali</Text></View>
                                    </View>
                                </>
                            ) : null}
                            {modal === 'match' || modal === 'editMatch' ? (
                                <>
                                    <Text style={styles.fieldLabel}>Avversario</Text>
                                    <TextInput style={styles.input} placeholder="Nome squadra avversaria" placeholderTextColor={colors.textSecondary} value={matchOpponent} onChangeText={setMatchOpponent} />
                                    <Text style={styles.fieldLabel}>Data della partita</Text>
                                    <TouchableOpacity style={styles.datePickerButton} onPress={() => setShowMatchDatePicker(true)} accessibilityRole="button" accessibilityLabel={`Seleziona data partita: ${matchDateValue.toLocaleDateString('it-IT')}`}>
                                        <Text style={styles.datePickerValue}>{matchDateValue.toLocaleDateString('it-IT', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</Text>
                                        <Text style={styles.datePickerAction}>Seleziona data</Text>
                                    </TouchableOpacity>
                                    {showMatchDatePicker ? (
                                        <DateTimePicker
                                            value={matchDateValue}
                                            mode="date"
                                            display="calendar"
                                            onChange={(_event, selectedDate) => {
                                                setShowMatchDatePicker(false)
                                                if (selectedDate) setMatchDateValue(selectedDate)
                                            }}
                                        />
                                    ) : null}
                                    <Text style={styles.fieldLabel}>Orario</Text>
                                    <View style={styles.timePickerRow}>
                                        <View style={styles.timePickerField}>
                                            <Text style={styles.timePickerLabel}>Ora</Text>
                                            <Picker selectedValue={matchHour} onValueChange={value => setMatchHour(String(value))} dropdownIconColor={colors.primary} style={styles.timePicker}>
                                                {Array.from({ length: 24 }, (_, hour) => (
                                                    <Picker.Item key={hour} label={String(hour).padStart(2, '0')} value={String(hour)} color={colors.textPrimary} />
                                                ))}
                                            </Picker>
                                        </View>
                                        <View style={styles.timePickerField}>
                                            <Text style={styles.timePickerLabel}>Minuti</Text>
                                            <Picker selectedValue={matchMinute} onValueChange={value => setMatchMinute(String(value))} dropdownIconColor={colors.primary} style={styles.timePicker}>
                                                {Array.from({ length: 60 }, (_, minute) => (
                                                    <Picker.Item key={minute} label={String(minute).padStart(2, '0')} value={String(minute)} color={colors.textPrimary} />
                                                ))}
                                            </Picker>
                                        </View>
                                    </View>
                                    <Text style={styles.searchHint}>Data e orario sono riferiti al fuso locale del dispositivo.</Text>
                                    <TextInput style={styles.input} placeholder="Impianto / luogo (opzionale)" placeholderTextColor={colors.textSecondary} value={matchVenue} onChangeText={setMatchVenue} />
                                    <TextInput style={styles.input} placeholder="Competizione (opzionale)" placeholderTextColor={colors.textSecondary} value={matchCompetition} onChangeText={setMatchCompetition} />
                                    <Text style={styles.fieldLabel}>Partita</Text>
                                    <View style={styles.roleRow}>
                                        {(['HOME', 'AWAY', 'NEUTRAL'] as const).map(value => (
                                            <TouchableOpacity key={value} style={[styles.roleChip, matchHomeAway === value && styles.roleChipActive]} onPress={() => setMatchHomeAway(value)} accessibilityRole="radio" accessibilityLabel={value === 'HOME' ? 'Casa' : value === 'AWAY' ? 'Trasferta' : 'Neutrale'} accessibilityState={{ selected: matchHomeAway === value }}>
                                                <Text style={[styles.roleChipText, matchHomeAway === value && styles.roleChipTextActive]}>{value === 'HOME' ? 'Casa' : value === 'AWAY' ? 'Trasferta' : 'Neutrale'}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </>
                            ) : null}
                            {modal === 'editTeamProfile' ? (
                                <>
                                    <Text style={styles.fieldLabel}>Nome squadra</Text>
                                    <TextInput style={styles.input} value={teamEditName} onChangeText={setTeamEditName} placeholder="Nome squadra" placeholderTextColor={colors.textSecondary} />
                                    <Text style={styles.fieldLabel}>Categoria / fascia d’età</Text>
                                    <TextInput style={styles.input} value={teamEditAgeGroup} onChangeText={setTeamEditAgeGroup} placeholder="Es. Under 17" placeholderTextColor={colors.textSecondary} />
                                    <Text style={styles.fieldLabel}>Categoria genere</Text>
                                    <TextInput style={styles.input} value={teamEditGenderCategory} onChangeText={setTeamEditGenderCategory} placeholder="Es. Maschile, Femminile, Mista" placeholderTextColor={colors.textSecondary} />
                                    <Text style={styles.colorLabel}>Colore principale</Text>
                                    <View style={styles.colorRow}>
                                        {['#FF8C00', '#E53935', '#1565C0', '#2E7D32', '#6A1B9A', '#F5F5F5'].map(color => (
                                            <TouchableOpacity key={'edit-primary-' + color} onPress={() => setTeamEditPrimaryColor(color)} style={[styles.colorSwatch, { backgroundColor: color }, teamEditPrimaryColor === color && styles.colorSwatchSelected]} accessibilityRole="radio" accessibilityLabel={`Colore principale ${color}`} accessibilityState={{ selected: teamEditPrimaryColor === color }} />
                                        ))}
                                    </View>
                                    <Text style={styles.colorLabel}>Colore secondario</Text>
                                    <View style={styles.colorRow}>
                                        {['#0B0F1A', '#FFFFFF', '#212121', '#263238', '#37474F', '#455A64'].map(color => (
                                            <TouchableOpacity key={'edit-secondary-' + color} onPress={() => setTeamEditSecondaryColor(color)} style={[styles.colorSwatch, { backgroundColor: color }, teamEditSecondaryColor === color && styles.colorSwatchSelected]} accessibilityRole="radio" accessibilityLabel={`Colore secondario ${color}`} accessibilityState={{ selected: teamEditSecondaryColor === color }} />
                                        ))}
                                    </View>
                                    <View style={[styles.teamPreview, { borderColor: teamEditPrimaryColor, backgroundColor: teamEditSecondaryColor }]}>
                                        <View style={[styles.previewDot, { backgroundColor: teamEditPrimaryColor }]} />
                                        <View><Text style={styles.previewTitle}>{teamEditName || 'Nome squadra'}</Text><Text style={styles.previewSubtitle}>Anteprima colori sociali</Text></View>
                                    </View>
                                    <View style={styles.publicDiscoveryRow}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.fieldLabel}>Mostra la squadra nella ricerca pubblica</Text>
                                            <Text style={styles.publicDiscoveryHint}>Se attivi, nome, sport, logo e colori saranno visibili anche agli ospiti. Roster e dati dei membri resteranno privati.</Text>
                                        </View>
                                        <Switch
                                            value={teamEditPubliclyDiscoverable}
                                            onValueChange={setTeamEditPubliclyDiscoverable}
                                            trackColor={{ false: colors.disabled, true: colors.primary }}
                                            thumbColor="#FFFFFF"
                                            accessibilityLabel="Rendi la squadra pubblicamente visibile"
                                        />
                                    </View>
                                </>
                            ) : null}
                            {modal === 'organizationMember' || modal === 'teamMember' || modal === 'editTeamMember' ? (
                                <>
                                    {modal !== 'editTeamMember' ? <Text style={styles.fieldLabel}>Cerca una persona</Text> : null}
                                    {modal !== 'editTeamMember' ? <TextInput
                                        style={styles.input}
                                        placeholder="Nome o username (almeno 2 caratteri)"
                                        placeholderTextColor="#94A3B8"
                                        value={memberSearch}
                                        onChangeText={value => { setMemberSearch(value); setSelectedMember(null) }}
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                    /> : null}
                                    {modal !== 'editTeamMember' && memberSearch.trim().length >= 2 && memberSearchQuery.isFetching ? <ActivityIndicator color={colors.primary} /> : null}
                                    {modal !== 'editTeamMember' && memberSearch.trim().length >= 2 && !memberSearchQuery.isFetching && (memberSearchQuery.data ?? []).length === 0 ? (
                                        <Text style={styles.searchHint}>Nessun profilo pubblico trovato. Controlla il nome o prova lo username.</Text>
                                    ) : null}
                                    {modal !== 'editTeamMember' ? (memberSearchQuery.data ?? []).map(person => (
                                        <TouchableOpacity key={person.id}
                                            style={[styles.personResult, selectedMember?.id === person.id && styles.personResultSelected]}
                                            onPress={() => { setSelectedMember(person) }}>
                                            <View style={styles.memberAvatar}><Text style={styles.memberAvatarText}>{(person.displayName || person.username || '?').slice(0, 1).toUpperCase()}</Text></View>
                                            <View style={styles.memberInfo}>
                                                <Text style={styles.memberName}>{person.displayName || person.username}</Text>
                                                <Text style={styles.memberRole}>@{person.username}</Text>
                                            </View>
                                            <Text style={styles.selectionMark}>{selectedMember?.id === person.id ? '✓' : '＋'}</Text>
                                        </TouchableOpacity>
                                    )) : null}
                                    {selectedMember && modal !== 'editTeamMember' ? <Text style={styles.selectedPerson}>Selezionato: {selectedMember.displayName || selectedMember.username}</Text> : null}
                                    {editingMember && modal === 'editTeamMember' ? <Text style={styles.selectedPerson}>{editingMember.displayName || editingMember.username}</Text> : null}
                                    {modal === 'teamMember' ? <Text style={styles.searchHint}>La persona deve già appartenere a questa organizzazione. Se non è ancora presente, aggiungila prima all’organizzazione.</Text> : null}
                                    {(modal === 'teamMember' || modal === 'editTeamMember') && teamMemberRole === 'PLAYER' ? <TextInput style={styles.input} placeholder="Numero maglia (opzionale, 0–99)" placeholderTextColor={colors.textSecondary} value={jerseyNumber} onChangeText={setJerseyNumber} keyboardType="number-pad" maxLength={2} /> : null}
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
                                    modal === 'organizationMember' ? submitOrganizationMember :
                                    modal === 'editTeamMember' ? submitTeamMemberEdit :
                                    modal === 'editTeamProfile' ? submitTeamProfileEdit : (modal === 'match' || modal === 'editMatch') ? submitTeamMatch : submitTeamMember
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
                refreshControl={<RefreshControl refreshing={organizationsQuery.isFetching || myTeamsQuery.isFetching || organizationTeamsQuery.isFetching} onRefresh={refreshAll} tintColor={colors.primary} />}
            >
                <Text style={styles.title} accessibilityRole="header">Organizzazioni e squadre</Text>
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
                    <View style={styles.teamProfileCard}>
                        {selectedTeamProfileQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
                        {selectedTeamProfileQuery.isError ? <View><Text style={styles.errorText}>Non è stato possibile caricare il profilo squadra.</Text><TouchableOpacity onPress={() => void selectedTeamProfileQuery.refetch()} disabled={selectedTeamProfileQuery.isFetching}><Text style={styles.smallButtonText}>{selectedTeamProfileQuery.isFetching ? 'Caricamento…' : 'Riprova'}</Text></TouchableOpacity></View> : null}
                        {selectedTeamProfileQuery.data ? (
                            <>
                                <View style={styles.teamProfileHeader}>
                                    {selectedTeamProfileQuery.data.logoUrl ? (
                                        <Image source={{ uri: selectedTeamProfileQuery.data.logoUrl }} style={styles.teamLogo} />
                                    ) : (
                                        <View style={[styles.teamLogoFallback, { backgroundColor: selectedTeamProfileQuery.data.secondaryColor || colors.cardBorder, borderColor: selectedTeamProfileQuery.data.primaryColor || colors.primary }]}>
                                            <Text style={[styles.teamLogoInitial, { color: selectedTeamProfileQuery.data.primaryColor || colors.primary }]}>{selectedTeamProfileQuery.data.name.slice(0, 1).toUpperCase()}</Text>
                                        </View>
                                    )}
                                    <View style={styles.teamProfileInfo}>
                                        <Text style={styles.teamProfileName}>{selectedTeamProfileQuery.data.name}</Text>
                                        <Text style={styles.teamMeta}>{selectedTeamProfileQuery.data.sportName || selectedTeamProfileQuery.data.sportCode}{selectedTeamProfileQuery.data.ageGroup ? ' · ' + selectedTeamProfileQuery.data.ageGroup : ''}</Text>
                                        <Text style={styles.teamMeta}>{selectedTeamProfileQuery.data.organizationName || selectedOrganization?.name || 'Squadra'}</Text>
                                        <Text style={styles.teamMeta}>{selectedTeamProfileQuery.data.activeMemberCount ?? (teamMembersQuery.data ?? []).length} membri</Text>
                                    </View>
                                </View>
                                <View style={styles.teamIdentityRow}>
                                    <View style={[styles.teamIdentitySwatch, { backgroundColor: selectedTeamProfileQuery.data.primaryColor || colors.primary }]} />
                                    <Text style={styles.teamMeta}>Principale</Text>
                                    <View style={[styles.teamIdentitySwatch, { backgroundColor: selectedTeamProfileQuery.data.secondaryColor || colors.background }]} />
                                    <Text style={styles.teamMeta}>Secondario</Text>
                                </View>
                                {canManageSelectedTeam ? (
                                    <View style={styles.teamProfileActions}>
                                        <TouchableOpacity style={styles.smallButton} onPress={startEditingTeamProfile} accessibilityRole="button" accessibilityLabel="Modifica profilo squadra">
                                            <Text style={styles.smallButtonText}>Modifica profilo</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.smallButton} onPress={pickTeamLogo} disabled={uploadTeamLogoMutation.isPending} accessibilityRole="button" accessibilityLabel="Cambia immagine squadra">
                                            {uploadTeamLogoMutation.isPending ? <ActivityIndicator color={colors.textPrimary} /> : <Text style={styles.smallButtonText}>Cambia immagine</Text>}
                                        </TouchableOpacity>
                                    </View>
                                ) : null}
                            </>
                        ) : null}
                    </View>
                ) : null}

                {selectedTeamId ? (
                    <View style={styles.membersCard}>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Calendario partite</Text>
                            {canManageSelectedTeam ? (
                                <TouchableOpacity style={styles.smallButton} onPress={openNewMatch}>
                                    <Text style={styles.smallButtonText}>+ Partita</Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>
                        <View style={styles.calendarMonthBar}>
                            <TouchableOpacity style={styles.calendarNavButton} onPress={() => changeCalendarMonth(-1)}><Text style={styles.calendarNavText}>‹</Text></TouchableOpacity>
                            <Text style={styles.calendarMonthTitle}>{calendarMonth.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</Text>
                            <TouchableOpacity style={styles.calendarNavButton} onPress={() => changeCalendarMonth(1)}><Text style={styles.calendarNavText}>›</Text></TouchableOpacity>
                        </View>
                        {teamMatchesQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
                        {teamMatchesQuery.isError ? <View><Text style={styles.errorText}>Non è stato possibile caricare il calendario.</Text><TouchableOpacity onPress={() => void teamMatchesQuery.refetch()} disabled={teamMatchesQuery.isFetching}><Text style={styles.smallButtonText}>{teamMatchesQuery.isFetching ? 'Caricamento…' : 'Riprova'}</Text></TouchableOpacity></View> : null}
                        {(teamMatchesQuery.data ?? []).map((match: TeamMatch) => (
                            <View key={match.id} style={styles.matchRow}>
                                <View style={styles.matchDate}>
                                    <Text style={styles.matchDateDay}>{new Date(match.startsAt).toLocaleDateString('it-IT', { day: '2-digit', month: 'short' })}</Text>
                                    <Text style={styles.matchDateTime}>{new Date(match.startsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</Text>
                                </View>
                                <View style={styles.memberInfo}>
                                    <Text style={styles.memberName}>{match.homeAway === 'AWAY' ? '@ ' : match.homeAway === 'HOME' ? 'vs ' : ''}{match.opponentName}</Text>
                                    <Text style={styles.memberRole}>{match.venueName || 'Luogo da definire'}{match.competitionName ? ' · ' + match.competitionName : ''}</Text>
                                    <Text style={styles.memberRole}>{match.status === 'CANCELLED' ? 'Annullata' : match.status === 'POSTPONED' ? 'Rinviata' : match.status === 'CONFIRMED' ? 'Confermata' : match.status === 'COMPLETED' ? 'Completata' : 'Programmata'}</Text>
                                </View>
                                {canManageSelectedTeam && match.status !== 'CANCELLED' && match.status !== 'COMPLETED' ? (
                                    <View style={styles.memberActions}>
                                        <TouchableOpacity style={styles.memberActionButton} onPress={() => startEditingMatch(match)}>
                                            <Text style={styles.memberActionText}>Modifica</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.memberRemoveButton} onPress={() => confirmCancelMatch(match)}>
                                            <Text style={styles.memberRemoveText}>Annulla</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : null}
                            </View>
                        ))}
                        {!teamMatchesQuery.isLoading && !teamMatchesQuery.isError && (teamMatchesQuery.data ?? []).length === 0 ? (
                            <Text style={styles.emptyText}>Nessuna partita in calendario. Aggiungi la prima partita.</Text>
                        ) : null}
                    </View>
                ) : null}

                {selectedTeamId ? (
                    <TeamMatchCallupPanel
                        teamId={selectedTeamId}
                        matches={teamMatchesQuery.data ?? []}
                        members={teamMembersQuery.data ?? []}
                        currentUserId={currentUserId}
                        canManage={canManageSelectedTeam}
                        initialMatchId={initialCallupMatchId}
                        initialMatchKey={routeParams.openKey ?? routeParams.notificationId ?? initialCallupMatchId}
                    />
                ) : null}

                {selectedTeamId ? (
                    <TeamMatchReportPanel
                        teamId={selectedTeamId}
                        matches={teamMatchesQuery.data ?? []}
                        canManage={canManageSelectedTeam}
                        canConfirm={canConfirmSelectedTeamReport}
                        initialMatchId={initialReportMatchId}
                        initialMatchKey={routeParams.openKey ?? routeParams.notificationId ?? initialReportMatchId}
                    />
                ) : null}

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
                        {teamMembersQuery.isError ? <View><Text style={styles.errorText}>Non hai i permessi per visualizzare i membri o si è verificato un errore.</Text><TouchableOpacity onPress={() => void teamMembersQuery.refetch()} disabled={teamMembersQuery.isFetching}><Text style={styles.smallButtonText}>{teamMembersQuery.isFetching ? 'Caricamento…' : 'Riprova'}</Text></TouchableOpacity></View> : null}
                        {(teamMembersQuery.data ?? []).map((member: TeamMember) => (
                            <View key={member.id} style={styles.memberRow}>
                                <MemberAvatar uri={member.avatarUrl} name={member.displayName || member.username || '?'} />
                                <View style={styles.memberInfo}>
                                    <Text style={styles.memberName}>{member.displayName || member.username || member.userId}</Text>
                                    <Text style={styles.memberRole}>{member.membershipRole}{member.jerseyNumber !== null && member.jerseyNumber !== undefined ? ' · #' + member.jerseyNumber : ''}</Text>
                                </View>
                                {canManageSelectedTeam ? (
                                    <View style={styles.memberActions}>
                                        <TouchableOpacity style={styles.memberActionButton} onPress={() => startEditingMember(member)}>
                                            <Text style={styles.memberActionText}>Modifica</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.memberRemoveButton} onPress={() => confirmRemoveMember(member)}>
                                            <Text style={styles.memberRemoveText}>Rimuovi</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : null}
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

function MemberAvatar({ uri, name }: { uri?: string | null; name: string }) {
    const [failedUri, setFailedUri] = useState<string | null>(null)
    const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'

    if (!uri || failedUri === uri) {
        return <View style={styles.memberAvatar}><Text style={styles.memberAvatarText}>{initials}</Text></View>
    }

    return (
        <Image
            source={{ uri }}
            style={styles.memberAvatarImage}
            onError={() => setFailedUri(uri)}
            accessibilityLabel={'Foto profilo di ' + name}
        />
    )
}

function TeamCard({ team, selected, onPress }: {
    team: OrganizationTeam
    selected: boolean
    onPress: () => void
}) {
    return (
        <TouchableOpacity style={[styles.teamCard, selected && styles.teamCardSelected]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${team.name}, ${team.sportName || team.sportCode}${team.ageGroup ? ', ' + team.ageGroup : ''}`} accessibilityHint={selected ? 'Nasconde i dettagli della squadra' : 'Mostra profilo, calendario e membri della squadra'} accessibilityState={{ expanded: selected }}>
            <View style={styles.teamCardHeader}>
                <View style={styles.teamTitleRow}>
                    <View style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: team.primaryColor || colors.primary, borderWidth: 3, borderColor: team.secondaryColor || colors.background }} />
                    <Text style={styles.teamName}>{team.name}</Text>
                </View>
                <Text style={styles.teamStatus}>{team.status}</Text>
            </View>
            <Text style={styles.teamMeta}>{team.sportName || team.sportCode}{team.ageGroup ? ' · ' + team.ageGroup : ''}</Text>
            {team.genderCategory ? <Text style={styles.teamMeta}>{team.genderCategory}</Text> : null}
            <Text style={styles.teamAction}>{selected ? 'Nascondi membri' : 'Visualizza membri'}</Text>
        </TouchableOpacity>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingBottom: 36 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    title: { color: colors.textPrimary, fontSize: 26, fontWeight: '700', marginBottom: 6 },
    subtitle: { color: colors.textSecondary, fontSize: 13, marginBottom: 24 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, marginBottom: 12, gap: 8 },
    sectionTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '700', flexShrink: 1 },
    standaloneTitle: { marginTop: 26, marginBottom: 12 },
    smallButton: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 8 },
    smallButtonText: { color: colors.textPrimary, fontSize: 12, fontWeight: '700' },
    actionRow: { flexDirection: 'row', gap: 7 },
    chipList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    organizationChip: { backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 10, padding: 12, minWidth: '46%' },
    organizationChipActive: { borderColor: colors.primary, backgroundColor: '#312E2B' },
    organizationChipTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
    organizationChipTitleActive: { color: colors.textPrimary },
    organizationChipRole: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },
    emptyCard: { backgroundColor: colors.cardElevated, borderRadius: 12, padding: 18, marginBottom: 8 },
    emptyTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 6 },
    emptyText: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
    teamCard: { backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 12, padding: 16, marginBottom: 10 },
    teamCardSelected: { borderColor: colors.primary },
    teamCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
    teamTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 },
    teamName: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', flexShrink: 1 },
    teamStatus: { color: colors.primary, fontSize: 10, fontWeight: '700' },
    teamMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 6 },
    teamAction: { color: colors.primary, fontSize: 11, marginTop: 10, fontWeight: '600' },
    teamProfileCard: { backgroundColor: colors.cardElevated, borderRadius: 14, padding: 14, marginTop: 18, borderWidth: 1, borderColor: colors.cardBorder },
    teamProfileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    teamLogo: { width: 76, height: 76, borderRadius: 14, backgroundColor: colors.background },
    teamLogoFallback: { width: 76, height: 76, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    teamLogoInitial: { fontSize: 32, fontWeight: '800' },
    teamProfileInfo: { flex: 1 },
    teamProfileName: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
    teamIdentityRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
    teamIdentitySwatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: colors.cardBorder },
    teamProfileActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
    datePickerButton: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 13, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    datePickerValue: { color: colors.textPrimary, fontSize: 13, fontWeight: '600', flex: 1, textTransform: 'capitalize' },
    datePickerAction: { color: colors.primary, fontSize: 11, fontWeight: '700' },
    timePickerRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
    timePickerField: { flex: 1, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 10, paddingHorizontal: 8, paddingTop: 7 },
    timePickerLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '600', paddingHorizontal: 6 },
    timePicker: { color: colors.textPrimary, height: 48, width: '100%' },
    calendarMonthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, marginBottom: 4 },
    calendarNavButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.cardBorder },
    calendarNavText: { color: colors.primary, fontSize: 24, lineHeight: 27, fontWeight: '700' },
    calendarMonthTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700', textTransform: 'capitalize' },
    matchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.cardBorder, gap: 10 },
    matchDate: { width: 58, alignItems: 'center', backgroundColor: colors.background, borderRadius: 9, paddingVertical: 7 },
    matchDateDay: { color: colors.primary, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
    matchDateTime: { color: colors.textSecondary, fontSize: 11, marginTop: 3 },
    membersCard: { backgroundColor: colors.cardElevated, borderRadius: 12, padding: 14, marginTop: 18 },
    memberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    memberAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.cardBorder, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
    memberAvatarImage: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.cardBorder, marginRight: 10 },
    memberAvatarText: { color: colors.textPrimary, fontWeight: '700' },
    memberInfo: { flex: 1 },
    memberActions: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 8 },
    memberActionButton: { borderWidth: 1, borderColor: colors.primary, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 6 },
    memberActionText: { color: colors.primary, fontSize: 10, fontWeight: '700' },
    memberRemoveButton: { borderWidth: 1, borderColor: colors.error, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 6 },
    memberRemoveText: { color: colors.error, fontSize: 10, fontWeight: '700' },
    memberName: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
    memberRole: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
    errorCard: { backgroundColor: '#451A1A', borderRadius: 10, padding: 14, marginBottom: 10 },
    errorText: { color: '#FCA5A5', fontSize: 12, marginBottom: 6 },
    linkText: { color: colors.primary, fontWeight: '700' },
    modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 20 },
    modalCard: { backgroundColor: colors.cardElevated, borderRadius: 16, padding: 18, maxHeight: '85%' },
    modalTitle: { color: colors.textPrimary, fontSize: 19, fontWeight: '700', marginBottom: 16 },
    fieldLabel: { color: colors.textSecondary, fontSize: 12, marginBottom: 8 },
    input: { backgroundColor: colors.background, color: colors.textPrimary, borderWidth: 1, borderColor: colors.disabled, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 11, fontSize: 14 },
    fieldGroup: { marginBottom: 10 },
    sportPreset: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.background, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, padding: 12, marginBottom: 12 },
    sportPresetText: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
    sportPresetHint: { color: colors.textSecondary, fontSize: 11 },
    colorLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 8, marginTop: 6 },
    colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 },
    colorSwatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.cardBorder },
    colorSwatchSelected: { borderColor: colors.textPrimary, borderWidth: 3, transform: [{ scale: 1.12 }] },
    publicDiscoveryRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, padding: 14, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
    publicDiscoveryHint: { color: colors.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 4 },
    teamPreview: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderRadius: 12, padding: 14, marginBottom: 10, gap: 12 },
    previewDot: { width: 22, height: 22, borderRadius: 11 },
    previewTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
    previewSubtitle: { color: colors.textSecondary, fontSize: 11, marginTop: 3 },
    searchHint: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 10 },
    personResult: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.background, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 10, padding: 10, marginBottom: 7 },
    personResultSelected: { borderColor: colors.primary, backgroundColor: '#312E2B' },
    selectionMark: { color: colors.primary, fontSize: 20, fontWeight: '700', paddingHorizontal: 6 },
    selectedPerson: { color: colors.primary, fontSize: 12, fontWeight: '600', marginBottom: 10 },
    roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4, marginBottom: 8 },
    roleChip: { borderWidth: 1, borderColor: colors.disabled, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7 },
    roleChipActive: { borderColor: colors.primary, backgroundColor: colors.primaryPressed },
    roleChipText: { color: colors.textSecondary, fontSize: 11 },
    roleChipTextActive: { color: colors.textPrimary, fontWeight: '700' },
    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
    secondaryButton: { borderWidth: 1, borderColor: '#64748B', borderRadius: 9, paddingHorizontal: 14, paddingVertical: 10 },
    secondaryButtonText: { color: colors.textPrimary, fontWeight: '600' },
    primaryButton: { backgroundColor: colors.primary, borderRadius: 9, paddingHorizontal: 18, paddingVertical: 10, minWidth: 92, alignItems: 'center' },
    primaryButtonText: { color: colors.textPrimary, fontWeight: '700' },
    disabledButton: { opacity: 0.6 },
})
