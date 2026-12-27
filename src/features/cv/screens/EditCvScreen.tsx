import React, { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
    View,
    Text,
    TextInput,
    ScrollView,
    TouchableOpacity,
    Alert,
    Modal,
} from 'react-native'
import { useRoute } from '@react-navigation/native'
import { getPlayerCv, updatePlayerCv, getCvHighlights, addExternalCvHighlight, deleteCvHighlight } from '../api/cv.api'
import { PlayerCv, PlayerCvTeam, PlayerCvHighlight } from '../types/cv.types'
import { globalStyles } from '@/shared/theme/globalStyles'
import { colors, spacing, radii, typography } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'

export default function EditCvScreen() {
    const route = useRoute<any>()

    const playerId = route.params?.playerId
    const { showError, showSuccess } = useGlobalAlert()


    const queryClient = useQueryClient()
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [isAddingHighlight, setIsAddingHighlight] = useState(false)
    const [cv, setCv] = useState<PlayerCv>({
        teams: [],
    })
    const [highlights, setHighlights] = useState<PlayerCvHighlight[]>([])
    const [showAddHighlightModal, setShowAddHighlightModal] = useState(false)
    const [newHighlightTitle, setNewHighlightTitle] = useState('')
    const [newHighlightUrl, setNewHighlightUrl] = useState('')
    const [newHighlightDescription, setNewHighlightDescription] = useState('')

    const load = async () => {
        setIsLoading(true)
        setLoadError(false)
        try {
            const data = await getPlayerCv(playerId)
            setCv({
                ...data,
                teams: data.teams ?? [],
            })
            // Load highlights
            const highlightsData = await getCvHighlights(playerId)
            setHighlights(highlightsData)
        } catch {
            setLoadError(true)
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        if (playerId) void load()
        else { setLoadError(true); setIsLoading(false) }
    }, [playerId])

    const addTeam = () => {
        const newTeam: PlayerCvTeam = {
            teamName: '',
            categoryId: 1,
        }

        setCv(prev => ({
            ...prev,
            teams: [...(prev.teams ?? []), newTeam],
        }))
    }

    const updateTeam = (
        index: number,
        field: keyof PlayerCvTeam,
        value: any
    ) => {
        const updatedTeams = [...(cv.teams ?? [])]
        updatedTeams[index] = {
            ...updatedTeams[index],
            [field]: value,
        }

        setCv({ ...cv, teams: updatedTeams })
    }

    const removeTeam = (index: number) => {
        const updatedTeams = [...(cv.teams ?? [])]
        updatedTeams.splice(index, 1)
        setCv({ ...cv, teams: updatedTeams })
    }

    const validateTeams = () => {
        if (!cv.teams || cv.teams.length === 0) {
            return true // No teams is valid
        }

        for (let i = 0; i < cv.teams.length; i++) {
            const team = cv.teams[i]
            if (!team.teamName || team.teamName.trim() === '') {
                showError('Errore', `Compila il nome della squadra ${i + 1}`)
                return false
            }
            if (!Number.isInteger(team.startYear) || team.startYear! < 1900 || team.startYear! > new Date().getFullYear() + 10) {
                showError('Errore', `Compila l'anno inizio della squadra ${i + 1}`)
                return false
            }
            if (!Number.isInteger(team.endYear) || team.endYear! < 1900 || team.endYear! > new Date().getFullYear() + 10) {
                showError('Errore', `Compila l'anno fine della squadra ${i + 1}`)
                return false
            }
            if (team.endYear! < team.startYear!) {
                showError('Errore', `L'anno fine della squadra ${i + 1} non può precedere l'anno di inizio`)
                return false
            }
        }
        return true
    }

    const save = async () => {
        if (!validateTeams()) {
            return
        }

        setIsSaving(true)
        try {
            await updatePlayerCv(playerId, cv)
            await queryClient.invalidateQueries({ queryKey: ['cv', playerId] })
            showSuccess('Successo', 'CV aggiornato')
        } catch {
            showError('Errore', 'Errore salvataggio CV')
        } finally {
            setIsSaving(false)
        }
    }

    const handleAddExternalHighlight = async () => {
        if (!newHighlightTitle.trim()) {
            showError('Errore', 'Il titolo è obbligatorio')
            return
        }
        if (!newHighlightUrl.trim()) {
            showError('Errore', 'L\'URL è obbligatorio')
            return
        }

        let parsedUrl: URL
        try { parsedUrl = new URL(newHighlightUrl.trim()) } catch { showError('Errore', 'Inserisci un URL valido'); return }
        if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') { showError('Errore', 'Sono consentiti soltanto link HTTP o HTTPS'); return }

        setIsAddingHighlight(true)
        try {
            await addExternalCvHighlight(playerId, parsedUrl.toString(), newHighlightTitle.trim(), newHighlightDescription.trim())
            showSuccess('Successo', 'Highlight aggiunto')
            setNewHighlightTitle('')
            setNewHighlightUrl('')
            setNewHighlightDescription('')
            setShowAddHighlightModal(false)
            await load()
        } catch (error: any) {
            showError('Errore', error.message || 'Impossibile aggiungere highlight')
        } finally {
            setIsAddingHighlight(false)
        }
    }

    const handleDeleteHighlight = (highlightId: string) => {
        Alert.alert(
            'Elimina highlight',
            'Sei sicuro di voler eliminare questo highlight?',
            [
                { text: 'Annulla', style: 'cancel' },
                {
                    text: 'Elimina',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteCvHighlight(playerId, highlightId)
                            showSuccess('Successo', 'Highlight eliminato')
                            await load()
                        } catch (error: any) {
                            showError('Errore', error.message || 'Impossibile eliminare highlight')
                        }
                    }
                }
            ]
        )
    }

    if (isLoading) return <View style={[globalStyles.container, { flex: 1, justifyContent: 'center', alignItems: 'center' }]}><Text style={{ color: colors.textPrimary }}>Caricamento CV…</Text></View>
    if (loadError) return <View style={[globalStyles.container, { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }]}><Text style={{ color: colors.textPrimary, textAlign: 'center', marginBottom: 14 }}>Impossibile caricare CV e highlights.</Text><TouchableOpacity onPress={() => { void load() }} accessibilityRole="button" accessibilityLabel="Riprova a caricare il CV"><Text style={{ color: colors.primary, fontWeight: '700' }}>Riprova</Text></TouchableOpacity></View>

    return (
        <ScrollView style={globalStyles.container}>
            <Text style={globalStyles.sectionTitle} accessibilityRole="header">
                Profilo CV
            </Text>

            <Text style={globalStyles.label}>Headline</Text>
            <TextInput
                style={globalStyles.input}
                placeholder="Titolo del profilo"
                accessibilityLabel="Titolo del CV sportivo"
                placeholderTextColor="#888"
                value={cv.headline}
                onChangeText={text =>
                    setCv({ ...cv, headline: text })
                }
            />

            <Text style={globalStyles.label}>Summary</Text>
            <TextInput
                style={[globalStyles.input, { height: 100 }]}
                multiline
                placeholder="Descrizione del profilo"
                accessibilityLabel="Descrizione del CV sportivo"
                placeholderTextColor="#888"
                value={cv.summary}
                onChangeText={text =>
                    setCv({ ...cv, summary: text })
                }
            />

            <Text style={globalStyles.sectionTitle}>
                Squadre
            </Text>

            {cv.teams?.map((team, index) => (
                <View
                    key={index}
                    style={{ marginBottom: 20 }}
                >
                    <TextInput
                        style={globalStyles.input}
                        placeholder="Nome squadra"
                        accessibilityLabel={`Nome squadra ${index + 1}`}
                        placeholderTextColor="#888"
                        value={team.teamName}
                        onChangeText={text =>
                            updateTeam(index, 'teamName', text)
                        }
                    />

                    <TextInput
                        style={globalStyles.input}
                        placeholder="Anno inizio (es. 2020)"
                        accessibilityLabel={`Anno inizio squadra ${index + 1}`}
                        keyboardType="numeric"
                        placeholderTextColor="#888"
                        value={
                            team.startYear
                                ? String(team.startYear)
                                : ''
                        }
                        onChangeText={text => {
                            // Allow empty or partial input during typing
                            if (text === '') {
                                updateTeam(index, 'startYear', undefined)
                                return
                            }
                            const year = Number(text)
                            // Only validate if input is complete (4 digits) or reasonable
                            if (text.length <= 4 && (text.length < 4 || (year >= 1900 && year <= new Date().getFullYear() + 10))) {
                                updateTeam(index, 'startYear', year)
                            }
                        }}
                    />

                    <TextInput
                        style={globalStyles.input}
                        placeholder="Anno fine (es. 2023)"
                        accessibilityLabel={`Anno fine squadra ${index + 1}`}
                        keyboardType="numeric"
                        placeholderTextColor="#888"
                        value={
                            team.endYear
                                ? String(team.endYear)
                                : ''
                        }
                        onChangeText={text => {
                            // Allow empty or partial input during typing
                            if (text === '') {
                                updateTeam(index, 'endYear', undefined)
                                return
                            }
                            const year = Number(text)
                            // Only validate if input is complete (4 digits) or reasonable
                            if (text.length <= 4 && (text.length < 4 || (year >= 1900 && year <= new Date().getFullYear() + 10))) {
                                updateTeam(index, 'endYear', year)
                            }
                        }}
                    />

                    <TouchableOpacity
                        style={globalStyles.button}
                        onPress={() => removeTeam(index)}
                        accessibilityRole="button"
                        accessibilityLabel={`Rimuovi squadra ${index + 1} dal CV`}
                    >
                        <Text style={globalStyles.buttonText}>Rimuovi</Text>
                    </TouchableOpacity>
                </View>
            ))}

            <TouchableOpacity style={globalStyles.button} onPress={addTeam} accessibilityRole="button" accessibilityLabel="Aggiungi squadra al CV">
                <Text style={globalStyles.buttonText}>Aggiungi squadra</Text>
            </TouchableOpacity>

            <Text style={globalStyles.sectionTitle}>
                Highlights
            </Text>

            {highlights.map((highlight, index) => (
                <View
                    key={highlight.id || index}
                    style={{ marginBottom: 20, backgroundColor: colors.card, padding: 16, borderRadius: 8 }}
                >
                    <Text style={{ color: colors.textPrimary, fontWeight: 'bold', fontSize: typography.body, marginBottom: 8 }}>
                        {highlight.title || 'Senza titolo'}
                    </Text>
                    {highlight.description && (
                        <Text style={{ color: colors.textSecondary, fontSize: typography.bodySmall, marginBottom: 8 }}>
                            {highlight.description}
                        </Text>
                    )}
                    {highlight.externalUrl && (
                        <Text style={{ color: colors.primary, fontSize: typography.caption, marginBottom: 8 }}>
                            {highlight.externalUrl}
                        </Text>
                    )}
                    <TouchableOpacity
                        style={[globalStyles.button, { backgroundColor: colors.error, marginTop: 8 }]}
                        onPress={() => handleDeleteHighlight(highlight.id || '')}
                        accessibilityRole="button"
                        accessibilityLabel={`Elimina highlight ${highlight.title || index + 1}`}
                    >
                        <Text style={globalStyles.buttonText}>Elimina</Text>
                    </TouchableOpacity>
                </View>
            ))}

            <TouchableOpacity
                style={[globalStyles.button, { backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.primary }]}
                onPress={() => setShowAddHighlightModal(true)}
                accessibilityRole="button"
                accessibilityLabel="Aggiungi link esterno agli highlights"
            >
                <Text style={globalStyles.buttonText}>Aggiungi link esterno</Text>
            </TouchableOpacity>

            <View style={{ marginTop: 30 }}>
                <TouchableOpacity style={globalStyles.button} onPress={save} disabled={isSaving} accessibilityRole="button" accessibilityLabel="Salva CV">
                    <Text style={globalStyles.buttonText}>{isSaving ? 'Salvataggio…' : 'Salva CV'}</Text>
                </TouchableOpacity>
            </View>

            {/* Add Highlight Modal */}
            <Modal
                visible={showAddHighlightModal}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowAddHighlightModal(false)}
            >
                <View style={{
                    flex: 1,
                    justifyContent: 'center',
                    alignItems: 'center',
                    backgroundColor: 'rgba(0, 0, 0, 0.8)'
                }}>
                    <View style={{
                        backgroundColor: colors.card,
                        padding: spacing.xl,
                        borderRadius: radii.md,
                        width: '90%',
                        maxWidth: 400
                    }}>
                        <Text style={{ color: colors.textPrimary, fontSize: typography.subtitle, fontWeight: 'bold', marginBottom: 20 }}>
                            Aggiungi Highlight
                        </Text>

                        <Text style={{ color: colors.textPrimary, marginBottom: 5 }}>Titolo *</Text>
                        <TextInput
                            style={globalStyles.input}
                            placeholder="Titolo del highlight"
                            accessibilityLabel="Titolo highlight"
                            placeholderTextColor="#888"
                            value={newHighlightTitle}
                            onChangeText={setNewHighlightTitle}
                        />

                        <Text style={{ color: colors.textPrimary, marginBottom: 5, marginTop: 10 }}>URL Video *</Text>
                        <TextInput
                            style={globalStyles.input}
                            placeholder="https://youtube.com/..."
                            accessibilityLabel="URL video highlight"
                            keyboardType="url"
                            autoCapitalize="none"
                            placeholderTextColor="#888"
                            value={newHighlightUrl}
                            onChangeText={setNewHighlightUrl}
                        />

                        <Text style={{ color: colors.textPrimary, marginBottom: 5, marginTop: 10 }}>Descrizione</Text>
                        <TextInput
                            style={[globalStyles.input, { height: 80 }]}
                            multiline
                            placeholder="Descrizione opzionale"
                            accessibilityLabel="Descrizione highlight"
                            placeholderTextColor="#888"
                            value={newHighlightDescription}
                            onChangeText={setNewHighlightDescription}
                        />

                        <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
                            <TouchableOpacity
                                style={[globalStyles.button, { flex: 1, backgroundColor: colors.cardElevated }]}
                                onPress={() => setShowAddHighlightModal(false)}
                        accessibilityRole="button"
                        accessibilityLabel="Annulla aggiunta highlight"
                            >
                                <Text style={globalStyles.buttonText}>Annulla</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[globalStyles.button, { flex: 1 }]}
                                onPress={handleAddExternalHighlight}
                                disabled={isAddingHighlight}
                                accessibilityRole="button"
                                accessibilityLabel="Aggiungi highlight esterno"
                            >
                                <Text style={globalStyles.buttonText}>Aggiungi</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    )
}