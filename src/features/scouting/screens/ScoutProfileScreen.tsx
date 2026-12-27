import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { colors } from '@/shared/theme/colors'
import {
  getMyScoutProfile,
  ScoutProfile,
  ScoutProfileInput,
  updateMyScoutProfile,
} from '../api/scouting.api'

const SPECIALIZATIONS = [
  ['TALENT_IDENTIFICATION', 'Individuazione talenti'],
  ['PLAYER_EVALUATION', 'Valutazione atleti'],
  ['VIDEO_ANALYSIS', 'Analisi video'],
  ['TACTICAL_ANALYSIS', 'Analisi tattica'],
  ['YOUTH_DEVELOPMENT', 'Settore giovanile'],
  ['RECRUITMENT', 'Recruiting'],
  ['GENERAL', 'Generale'],
] as const

const splitTags = (value: string) => value.split(',').map(item => item.trim()).filter(Boolean)

export default function ScoutProfileScreen() {
  const [profile, setProfile] = useState<ScoutProfile | null>(null)
  const [form, setForm] = useState<ScoutProfileInput>({
    headline: '',
    bio: '',
    experienceYears: null,
    organizationName: '',
    specializations: [],
    competitionLevels: [],
    geographicAreas: [],
    visibility: 'PRIVATE',
  })
  const [levelsText, setLevelsText] = useState('')
  const [areasText, setAreasText] = useState('')
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { showError, showSuccess } = useGlobalAlert()

  const loadProfile = async () => {
    setLoading(true)
    try {
      const current = await getMyScoutProfile()
      setProfile(current)
      setForm({
        headline: current.headline || '',
        bio: current.bio || '',
        experienceYears: current.experienceYears ?? null,
        organizationName: current.organizationName || '',
        specializations: current.specializations || [],
        competitionLevels: current.competitionLevels || [],
        geographicAreas: current.geographicAreas || [],
        visibility: current.visibility || 'PRIVATE',
      })
      setLevelsText((current.competitionLevels || []).join(', '))
      setAreasText((current.geographicAreas || []).join(', '))
      setEditing(!current.headline && !current.bio && !current.specializations?.length)
    } catch {
      showError('Profilo non disponibile', 'Non è stato possibile caricare il profilo Scout.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadProfile() }, [])

  const toggleSpecialization = (value: string) => {
    setForm(current => ({
      ...current,
      specializations: current.specializations.includes(value)
        ? current.specializations.filter(item => item !== value)
        : [...current.specializations, value],
    }))
  }

  const save = async () => {
    if (saving) return
    const input: ScoutProfileInput = {
      ...form,
      competitionLevels: splitTags(levelsText),
      geographicAreas: splitTags(areasText),
      experienceYears: form.experienceYears ?? null,
      specializations: form.specializations || [],
      visibility: form.visibility || 'PRIVATE',
    }
    setSaving(true)
    try {
      const saved = await updateMyScoutProfile(input)
      setProfile(saved)
      setForm({
        headline: saved.headline || '',
        bio: saved.bio || '',
        experienceYears: saved.experienceYears ?? null,
        organizationName: saved.organizationName || '',
        specializations: saved.specializations || [],
        competitionLevels: saved.competitionLevels || [],
        geographicAreas: saved.geographicAreas || [],
        visibility: saved.visibility || 'PRIVATE',
      })
      setEditing(false)
      showSuccess('Profilo salvato', 'Le informazioni professionali Scout sono state aggiornate.')
    } catch (error: any) {
      showError('Salvataggio non riuscito', error?.message || 'Non è stato possibile salvare il profilo. Riprova.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#F97316" /></View>
  if (!profile) return (
    <View style={styles.center}>
      <Text style={styles.body}>Impossibile caricare il profilo Scout.</Text>
      <TouchableOpacity style={styles.primaryButton} onPress={() => void loadProfile()}>
        <Text style={styles.primaryButtonText}>Riprova</Text>
      </TouchableOpacity>
    </View>
  )

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(profile.displayName || 'S').trim().charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.title}>Profilo Scout</Text>
          <Text style={styles.subtitle}>{profile.displayName || 'Il tuo profilo professionale'}</Text>
          <View style={[styles.visibility, form.visibility === 'PUBLIC' ? styles.publicVisibility : styles.privateVisibility]}>
            <Text style={styles.visibilityText}>{form.visibility === 'PUBLIC' ? 'Visibile pubblicamente' : 'Visibile solo a te'}</Text>
          </View>
        </View>

        {editing ? (
          <>
            <Text style={styles.sectionTitle}>Presentazione professionale</Text>
            <Text style={styles.label}>Titolo / ruolo</Text>
            <TextInput style={styles.input} value={form.headline || ''} onChangeText={headline => setForm(current => ({ ...current, headline }))} placeholder="Es. Scout settore giovanile" placeholderTextColor="#6B7280" maxLength={120} />
            <Text style={styles.label}>Biografia</Text>
            <TextInput style={[styles.input, styles.multiline]} value={form.bio || ''} onChangeText={bio => setForm(current => ({ ...current, bio }))} placeholder="Descrivi il tuo percorso e il tuo approccio allo scouting..." placeholderTextColor="#6B7280" multiline maxLength={4000} />
            <Text style={styles.label}>Anni di esperienza</Text>
            <TextInput style={styles.input} value={form.experienceYears == null ? '' : String(form.experienceYears)} onChangeText={value => setForm(current => ({ ...current, experienceYears: value.trim() === '' ? null : Math.max(0, Math.min(60, Number.parseInt(value, 10) || 0)) }))} keyboardType="number-pad" placeholder="Es. 5" placeholderTextColor="#6B7280" />
            <Text style={styles.label}>Società / organizzazione (facoltativo)</Text>
            <TextInput style={styles.input} value={form.organizationName || ''} onChangeText={organizationName => setForm(current => ({ ...current, organizationName }))} placeholder="Nome organizzazione" placeholderTextColor="#6B7280" maxLength={160} />

            <Text style={styles.sectionTitle}>Aree di specializzazione</Text>
            <View style={styles.chips}>
              {SPECIALIZATIONS.map(([value, label]) => {
                const selected = form.specializations.includes(value)
                return (
                  <TouchableOpacity key={value} onPress={() => toggleSpecialization(value)} style={[styles.chip, selected && styles.chipSelected]} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}>
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>

            <Text style={styles.label}>Categorie / livelli osservati</Text>
            <TextInput style={styles.input} value={levelsText} onChangeText={setLevelsText} placeholder="Es. U15, U17, Serie B (separati da virgola)" placeholderTextColor="#6B7280" maxLength={500} />
            <Text style={styles.label}>Aree geografiche di interesse</Text>
            <TextInput style={styles.input} value={areasText} onChangeText={setAreasText} placeholder="Es. Lombardia, Nord Italia (separate da virgola)" placeholderTextColor="#6B7280" maxLength={500} />

            <Text style={styles.sectionTitle}>Visibilità</Text>
            <View style={styles.visibilityChoices}>
              <TouchableOpacity onPress={() => setForm(current => ({ ...current, visibility: 'PRIVATE' }))} style={[styles.choice, form.visibility !== 'PUBLIC' && styles.choiceSelected]}>
                <Text style={styles.choiceText}>Privato</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setForm(current => ({ ...current, visibility: 'PUBLIC' }))} style={[styles.choice, form.visibility === 'PUBLIC' && styles.choiceSelected]}>
                <Text style={styles.choiceText}>Pubblico</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.hint}>Se pubblico, saranno visibili solo queste informazioni professionali. Note scouting, filtri salvati, ricerche e dati dell'account non vengono pubblicati.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => void save()} disabled={saving}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>Salva profilo</Text>}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Presentazione</Text>
              <Text style={styles.headline}>{profile.headline || 'Titolo non inserito'}</Text>
              <Text style={styles.body}>{profile.bio || 'Aggiungi una biografia per presentare il tuo percorso.'}</Text>
              <Text style={styles.meta}>Esperienza: {profile.experienceYears ?? 'Non indicata'} {profile.experienceYears === 1 ? 'anno' : 'anni'}</Text>
              {!!profile.organizationName && <Text style={styles.meta}>Organizzazione: {profile.organizationName}</Text>}
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Specializzazioni</Text>
              <View style={styles.chips}>
                {(profile.specializations || []).map(value => <View key={value} style={styles.chip}><Text style={styles.chipText}>{SPECIALIZATIONS.find(item => item[0] === value)?.[1] || value}</Text></View>)}
                {!profile.specializations?.length && <Text style={styles.body}>Nessuna specializzazione indicata.</Text>}
              </View>
              <Text style={styles.label}>Categorie / livelli</Text>
              <Text style={styles.body}>{(profile.competitionLevels || []).join(', ') || 'Non indicati'}</Text>
              <Text style={styles.label}>Aree geografiche</Text>
              <Text style={styles.body}>{(profile.geographicAreas || []).join(', ') || 'Non indicate'}</Text>
            </View>
            <TouchableOpacity style={styles.primaryButton} onPress={() => setEditing(true)}>
              <Text style={styles.primaryButtonText}>Modifica profilo</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  header: { alignItems: 'center', paddingVertical: 18, marginBottom: 16 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.cardElevated, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { color: colors.primary, fontSize: 30, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, marginTop: 5 },
  visibility: { marginTop: 10, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  publicVisibility: { backgroundColor: colors.successBorder },
  privateVisibility: { backgroundColor: colors.disabled },
  visibilityText: { color: colors.textPrimary, fontSize: 12, fontWeight: '600' },
  section: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, marginBottom: 16 },
  sectionTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginTop: 16, marginBottom: 12 },
  label: { color: colors.textSecondary, fontSize: 13, marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: colors.cardElevated, color: colors.textPrimary, borderRadius: 10, padding: 13, fontSize: 15 },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.disabled, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  chipSelected: { backgroundColor: colors.primaryPressed, borderColor: colors.primary },
  chipText: { color: colors.textSecondary, fontSize: 13 },
  chipTextSelected: { color: colors.textPrimary, fontWeight: '700' },
  visibilityChoices: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, padding: 12, borderRadius: 10, alignItems: 'center', backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.disabled },
  choiceSelected: { borderColor: colors.primary, backgroundColor: colors.primaryPressed },
  choiceText: { color: colors.textPrimary, fontWeight: '600' },
  hint: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 10, marginBottom: 16 },
  primaryButton: { backgroundColor: colors.primary, borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 18 },
  primaryButtonText: { color: colors.textPrimary, fontWeight: '700', fontSize: 15 },
  headline: { color: colors.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: 8 },
  body: { color: colors.textSecondary, fontSize: 14, lineHeight: 21 },
  meta: { color: colors.textSecondary, fontSize: 13, marginTop: 8 },
})
