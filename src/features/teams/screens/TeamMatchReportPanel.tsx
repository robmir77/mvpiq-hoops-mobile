import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Linking, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { colors } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import {
    TeamMatch, TeamMatchReport, getTeamMatchReport, createTeamMatchReport,
    updateTeamMatchReport, submitTeamMatchReport, confirmTeamMatchReport, uploadTeamMatchReportAttachment,
} from '../api/organizationTeams.api'

type Props = { teamId: string; matches: TeamMatch[]; canManage: boolean; canConfirm: boolean; initialMatchId?: string | null; initialMatchKey?: string | null }
export default function TeamMatchReportPanel({ teamId, matches, canManage, canConfirm, initialMatchId, initialMatchKey }: Props) {
    const qc = useQueryClient()
    const { showSuccess, showError, showWarning } = useGlobalAlert()
    const [expanded, setExpanded] = useState<string | null>(null)
    const handledInitialMatchKey = useRef<string | null>(null)
    useEffect(() => {
        if (!initialMatchId || !matches.some(match => match.id === initialMatchId)) return
        const key = initialMatchKey ?? initialMatchId
        if (handledInitialMatchKey.current === key) return
        handledInitialMatchKey.current = key
        setExpanded(initialMatchId)
    }, [initialMatchId, initialMatchKey, matches])
    const [home, setHome] = useState(''); const [away, setAway] = useState('')
    const [periods, setPeriods] = useState([{home:'',away:''},{home:'',away:''},{home:'',away:''},{home:'',away:''}])
    const [statistics, setStatistics] = useState<Record<string, {home:string;away:string}>>({
        rebounds:{home:'',away:''}, assists:{home:'',away:''}, turnovers:{home:'',away:''},
        steals:{home:'',away:''}, blocks:{home:'',away:''}, fouls:{home:'',away:''},
    })
    const [notes, setNotes] = useState(''); const [officialUrl, setOfficialUrl] = useState('')
    const query = useQuery({ queryKey:['teams',teamId,'matches',expanded,'report'], queryFn:()=>getTeamMatchReport(teamId,expanded as string), enabled:!!expanded, retry:false })
    const report = query.data
    useEffect(() => {
        if (!report) return
        setHome(report.homeScore == null ? '' : String(report.homeScore))
        setAway(report.awayScore == null ? '' : String(report.awayScore))
        setNotes(report.notes || '')
        const savedPeriods = report.periodScores || []
        setPeriods(Array.from({length:Math.max(4,...savedPeriods.map(x=>x.period))},(_,i)=> {
            const p=i+1;
            const row = report.periodScores?.find(x=>x.period===p)
            return {home: row ? String(row.homeScore) : '', away: row ? String(row.awayScore) : ''}
        }))
        const savedStats = (report.statistics || {}) as Record<string, any>
        setStatistics(old => Object.fromEntries(Object.keys(old).map(key => [key, {
            home: savedStats.home?.[key] == null ? '' : String(savedStats.home[key]),
            away: savedStats.away?.[key] == null ? '' : String(savedStats.away[key]),
        }])))
    }, [report?.id, report?.status, report?.homeScore, report?.awayScore, report?.periodScores, report?.statistics, report?.notes])
    useEffect(() => {
        if (!report) return
        setOfficialUrl(report.officialReportFileName ? '' : report.officialReportUrl || '')
    }, [report?.id, report?.officialReportFileName, report?.officialReportUrl])
    const refresh = async () => { await qc.invalidateQueries({queryKey:['teams',teamId,'matches',expanded,'report']}); await qc.invalidateQueries({queryKey:['teams',teamId,'matches']}) }
    const parseNonNegativeInteger = (value: string, label: string): number | null => {
        if (value.trim() === '') return null
        if (!/^\d+$/.test(value.trim())) throw new Error(label + ': inserisci un numero intero non negativo.')
        const parsed = Number(value)
        if (!Number.isSafeInteger(parsed)) throw new Error(label + ': valore non valido.')
        return parsed
    }
    const payload = (): Partial<TeamMatchReport> => {
        const homeScore = parseNonNegativeInteger(home, 'Punteggio casa')
        const awayScore = parseNonNegativeInteger(away, 'Punteggio ospiti')
        const periodScores = periods.flatMap((p,i)=> {
            if (p.home.trim() === '' && p.away.trim() === '') return []
            if (p.home.trim() === '' || p.away.trim() === '') throw new Error('Completa entrambi i punteggi del periodo ' + (i+1))
            return [{
                period: i+1,
                homeScore: parseNonNegativeInteger(p.home, 'Periodo ' + (i+1) + ' casa') as number,
                awayScore: parseNonNegativeInteger(p.away, 'Periodo ' + (i+1) + ' ospiti') as number,
            }]
        })
        const homeStats: Record<string, number> = {}
        const awayStats: Record<string, number> = {}
        Object.entries(statistics).forEach(([key, value]) => {
            const h = parseNonNegativeInteger(value.home, 'Statistica ' + key + ' casa')
            const a = parseNonNegativeInteger(value.away, 'Statistica ' + key + ' ospiti')
            if (h != null) homeStats[key] = h
            if (a != null) awayStats[key] = a
        })
        return {
            homeScore, awayScore, periodScores,
            statistics: { home: homeStats, away: awayStats },
            notes, officialReportUrl: report?.officialReportFileName ? null : officialUrl.trim() || null,
        }
    }
    const save = useMutation({ mutationFn:()=>report?.status==='NOT_CREATED'
        ? createTeamMatchReport(teamId,expanded as string,payload())
        : updateTeamMatchReport(teamId,expanded as string,payload()),
        onSuccess:async()=>{await refresh();showSuccess('Referto salvato','La bozza è stata aggiornata.')},
        onError:e=>showError('Salvataggio non riuscito',(e as any)?.response?.data?.message||'Impossibile salvare il referto.') })
    const submit = useMutation({mutationFn:async()=>{await updateTeamMatchReport(teamId,expanded as string,payload());return submitTeamMatchReport(teamId,expanded as string)},onSuccess:async()=>{await refresh();showSuccess('Referto inviato','Le modifiche sono state salvate e il referto è in attesa di conferma.')},onError:e=>showError('Invio non riuscito',(e as any)?.response?.data?.message||'Impossibile salvare e inviare il referto.')})
    const confirm = useMutation({mutationFn:()=>confirmTeamMatchReport(teamId,expanded as string),onSuccess:async()=>{await refresh();showSuccess('Referto confermato','Il risultato è stato confermato.')},onError:e=>showError('Conferma non riuscita',(e as any)?.response?.data?.message||'Impossibile confermare il referto.')})
    const attachment = useMutation({
        mutationFn: async (asset: { uri: string; name: string; mimeType: string }) => {
            if (report?.status === 'NOT_CREATED') {
                await createTeamMatchReport(teamId, expanded as string, {})
            }
            return uploadTeamMatchReportAttachment(teamId, expanded as string, asset)
        },
        onSuccess: async () => {
            await refresh()
            showSuccess('Allegato caricato', 'Il referto ufficiale è stato archiviato in modo privato.')
        },
        onError: e => showError('Caricamento non riuscito', (e as any)?.response?.data?.message || 'Impossibile caricare il documento.')
    })
    const pickAttachment = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['application/pdf', 'image/jpeg', 'image/png'],
                copyToCacheDirectory: true,
                multiple: false,
            })
            if (result.canceled || !result.assets?.length) return
            const file = result.assets[0]
            if (!file.mimeType || !['application/pdf','image/jpeg','image/png'].includes(file.mimeType)) {
                showError('Formato non supportato', 'Scegli un PDF, un’immagine JPEG o PNG.')
                return
            }
            if (file.size != null && file.size > 10 * 1024 * 1024) {
                showError('File troppo grande', 'Il limite per il referto è 10 MB.')
                return
            }
            attachment.mutate({ uri: file.uri, name: file.name || 'referto', mimeType: file.mimeType })
        } catch {
            showError('Selezione non riuscita', 'Non è stato possibile aprire i documenti del dispositivo.')
        }
    }
    const openOfficialReport = async () => {
        try {
            const latest = await getTeamMatchReport(teamId, expanded as string)
            if (!latest.officialReportUrl) {
                showError('Referto non disponibile', 'Non è presente un allegato o un link ufficiale.')
                return
            }
            await Linking.openURL(latest.officialReportUrl)
        } catch {
            showError('Apertura non riuscita', 'Non è stato possibile recuperare o aprire il referto.')
        }
    }
    const requestSubmit = () => {
        try {
            const values = payload()
            if (values.homeScore == null || values.awayScore == null) {
                showError('Risultato incompleto', 'Inserisci entrambi i punteggi finali prima di inviare il referto.')
                return
            }
            showWarning('Inviare il referto?', 'Dopo l’invio non sarà più modificabile.', () => submit.mutate())
        } catch (error) {
            showError('Dati non validi', error instanceof Error ? error.message : 'Controlla i punteggi e le statistiche inserite.')
        }
    }
    const busy = save.isPending || submit.isPending || confirm.isPending || attachment.isPending
    const editable = canManage && (!report || report.status==='NOT_CREATED' || report.status==='DRAFT')
    return <View style={styles.card}>
        <Text style={styles.title}>Referti e risultati</Text>
        <Text style={styles.hint}>Inserisci il risultato finale e i parziali. L’invio richiede la conferma di un responsabile dell’organizzazione.</Text>
        {matches.filter(m=>m.status!=='CANCELLED').map(match=><View key={match.id} style={styles.match}>
            <TouchableOpacity style={styles.row} onPress={()=>setExpanded(expanded===match.id?null:match.id)} accessibilityRole="button" accessibilityLabel={"Referto partita contro " + match.opponentName} accessibilityHint={expanded===match.id ? "Chiude il referto." : "Apre il referto e il risultato della partita."} accessibilityState={{ expanded: expanded===match.id }}>
                <View style={{flex:1}}><Text style={styles.matchTitle}>{match.opponentName}</Text><Text style={styles.hint}>{new Date(match.startsAt).toLocaleDateString('it-IT')}</Text></View>
                <Text style={styles.action}>{expanded===match.id?'Chiudi':'Apri referto'}</Text>
            </TouchableOpacity>
            {expanded===match.id ? <View>
                {query.isLoading ? <ActivityIndicator color={colors.primary}/> : null}
                {query.isError ? (
                    <View>
                        <Text style={styles.error}>Non è stato possibile caricare il referto. Verifica la connessione o i permessi.</Text>
                        <TouchableOpacity style={styles.secondary} onPress={() => query.refetch()} disabled={query.isFetching} accessibilityRole="button" accessibilityLabel="Riprova caricamento referto">
                            <Text style={styles.buttonText}>{query.isFetching ? 'Caricamento…' : 'Riprova'}</Text>
                        </TouchableOpacity>
                    </View>
                ) : null}
                {report ? <>
                    <Text style={styles.status}>Stato: {report.status==='NOT_CREATED'?'Da compilare':report.status==='DRAFT'?'Bozza':report.status==='SUBMITTED'?'Inviato':'Confermato'}</Text>
                    {editable ? <>
                        <Text style={styles.label}>Risultato finale</Text>
                        <View style={styles.scoreRow}>
                            <TextInput style={styles.score} value={home} onChangeText={setHome} keyboardType="number-pad" placeholder="Casa" placeholderTextColor={colors.textMuted} accessibilityLabel="Punteggio finale squadra di casa"/>
                            <Text style={styles.vs}>—</Text>
                            <TextInput style={styles.score} value={away} onChangeText={setAway} keyboardType="number-pad" placeholder="Ospiti" placeholderTextColor={colors.textMuted} accessibilityLabel="Punteggio finale squadra ospite"/>
                        </View>
                        <Text style={styles.label}>Parziali per periodo</Text>
                        {periods.map((p,i)=><View key={i} style={styles.periodRow}>
                            <Text style={styles.periodLabel}>{i<4?'Q'+(i+1):'OT'+(i-3)}</Text>
                            <TextInput style={styles.periodInput} value={p.home} onChangeText={v=>setPeriods(old=>old.map((x,j)=>j===i?{...x,home:v}:x))} keyboardType="number-pad" placeholder="Casa" placeholderTextColor={colors.textMuted} accessibilityLabel={`Punteggio casa ${i<4 ? "quarto " + (i+1) : "overtime " + (i-3)}`}/>
                            <Text style={styles.vs}>—</Text>
                            <TextInput style={styles.periodInput} value={p.away} onChangeText={v=>setPeriods(old=>old.map((x,j)=>j===i?{...x,away:v}:x))} keyboardType="number-pad" placeholder="Ospiti" placeholderTextColor={colors.textMuted} accessibilityLabel={`Punteggio ospiti ${i<4 ? "quarto " + (i+1) : "overtime " + (i-3)}`}/>
                        </View>)}
                        <TouchableOpacity style={styles.addPeriod} disabled={periods.length>=8} onPress={()=>setPeriods(old=>[...old,{home:'',away:''}])} accessibilityRole="button" accessibilityLabel="Aggiungi periodo supplementare">
                            <Text style={styles.action}>+ Aggiungi overtime</Text>
                        </TouchableOpacity>
                        <Text style={styles.label}>Statistiche squadra</Text>
                        {Object.entries(statistics).map(([key,value])=><View key={key} style={styles.statRow}>
                            <Text style={styles.statLabel}>{({rebounds:'Rimbalzi',assists:'Assist',turnovers:'Palle perse',steals:'Palle recuperate',blocks:'Stoppate',fouls:'Falli'} as Record<string,string>)[key]}</Text>
                            <TextInput style={styles.statInput} value={value.home} onChangeText={v=>setStatistics(old=>({...old,[key]:{...old[key],home:v}}))} keyboardType="number-pad" placeholder="Casa" placeholderTextColor={colors.textMuted} accessibilityLabel={`${key} squadra di casa`}/>
                            <TextInput style={styles.statInput} value={value.away} onChangeText={v=>setStatistics(old=>({...old,[key]:{...old[key],away:v}}))} keyboardType="number-pad" placeholder="Ospiti" placeholderTextColor={colors.textMuted} accessibilityLabel={`${key} squadra ospite`}/>
                        </View>)}
                        <Text style={styles.label}>Note e referto ufficiale</Text>
                        <TextInput style={[styles.input,styles.multiline]} multiline value={notes} onChangeText={setNotes} placeholder="Note sul referto" placeholderTextColor={colors.textMuted} accessibilityLabel="Note sul referto"/>
                        <TouchableOpacity style={styles.secondary} disabled={busy} onPress={pickAttachment} accessibilityRole="button" accessibilityLabel={report.officialReportFileName ? "Sostituisci allegato referto" : "Allega referto ufficiale"}>
                            <Text style={styles.buttonText}>{attachment.isPending ? 'Caricamento allegato…' : report.officialReportFileName ? 'Sostituisci allegato PDF/immagine' : 'Allega referto PDF/immagine'}</Text>
                        </TouchableOpacity>
                        {!!report.officialReportFileName ? <Text style={styles.hint}>Allegato: {report.officialReportFileName} · {report.officialReportMimeType || 'documento'}{report.officialReportSizeBytes ? ' · ' + (report.officialReportSizeBytes / 1024 / 1024).toFixed(2) + ' MB' : ''}</Text> : null}
                        {!!report.officialReportUrl ? <TouchableOpacity style={styles.secondary} onPress={openOfficialReport} accessibilityRole="button" accessibilityLabel="Apri referto allegato"><Text style={styles.buttonText}>Apri referto allegato</Text></TouchableOpacity> : null}
                        <TextInput style={styles.input} value={officialUrl} onChangeText={setOfficialUrl} autoCapitalize="none" placeholder="Link esterno (facoltativo)" placeholderTextColor={colors.textMuted} accessibilityLabel="Link esterno al referto ufficiale"/>
                        <TouchableOpacity style={styles.secondary} disabled={busy} onPress={()=>save.mutate()} accessibilityRole="button" accessibilityLabel="Salva bozza referto"><Text style={styles.buttonText}>Salva bozza</Text></TouchableOpacity>
                        {report.status==='DRAFT' ? <TouchableOpacity style={styles.primary} disabled={busy} onPress={requestSubmit} accessibilityRole="button" accessibilityLabel="Invia referto per conferma"><Text style={styles.buttonText}>Invia per conferma</Text></TouchableOpacity> : null}
                    </> : <>
                        <Text style={styles.finalScore}>{report.homeScore ?? '—'} : {report.awayScore ?? '—'}</Text>
                        {report.periodScores?.map(p=><Text key={p.period} style={styles.hint}>{p.period<=4?'Q'+p.period:'OT'+(p.period-4)}: {p.homeScore} – {p.awayScore}</Text>)}
                        {Object.keys(report.statistics?.home || {}).length>0 || Object.keys(report.statistics?.away || {}).length>0 ? <View style={{marginTop:8}}>
                            <Text style={styles.label}>Statistiche</Text>
                            {(['rebounds','assists','turnovers','steals','blocks','fouls'] as const).map(key => {
                                const labels = {rebounds:'Rimbalzi',assists:'Assist',turnovers:'Palle perse',steals:'Recuperi',blocks:'Stoppate',fouls:'Falli'}
                                const h = report.statistics?.home?.[key]; const a = report.statistics?.away?.[key]
                                return h == null && a == null ? null : <Text key={key} style={styles.hint}>{labels[key]}: {h ?? '—'} – {a ?? '—'}</Text>
                            })}
                        </View> : null}
                        {report.history?.length ? <View style={{marginTop:10}}>
                            <Text style={styles.label}>Cronologia</Text>
                            {report.history.map((event,i)=><Text key={i} style={styles.hint}>{event.eventType==='CREATED'?'Creato':event.eventType==='UPDATED'?'Modificato':event.eventType==='SUBMITTED'?'Inviato':'Confermato'} · {event.actorName || 'Responsabile'} · {new Date(event.createdAt).toLocaleString('it-IT')}</Text>)}
                        </View> : null}
                        {!!report.notes && <Text style={styles.hint}>{report.notes}</Text>}
                        {!!report.officialReportUrl ? <TouchableOpacity style={styles.secondary} onPress={openOfficialReport}>
                            <Text style={styles.buttonText}>{report.officialReportFileName ? 'Apri allegato: ' + report.officialReportFileName : 'Apri referto ufficiale'}</Text>
                        </TouchableOpacity> : null}
                    </>}
                    {canConfirm && report.status==='SUBMITTED' ? <TouchableOpacity style={styles.primary} disabled={busy} onPress={()=>showWarning('Confermare il risultato?','La conferma rende ufficiale il referto.',()=>confirm.mutate())} accessibilityRole="button" accessibilityLabel="Conferma referto ufficiale"><Text style={styles.buttonText}>Conferma referto</Text></TouchableOpacity> : null}
                </> : null}
            </View>:null}
        </View>)}
    </View>
}
const styles=StyleSheet.create({
 card:{backgroundColor:colors.cardElevated,borderRadius:12,padding:14,marginTop:18,borderWidth:1,borderColor:colors.cardBorder},
 title:{color:colors.textPrimary,fontSize:17,fontWeight:'700'},hint:{color:colors.textSecondary,fontSize:11,lineHeight:16,marginTop:4},
 match:{borderTopWidth:1,borderTopColor:colors.cardBorder,marginTop:10},row:{flexDirection:'row',alignItems:'center',paddingVertical:12},
 matchTitle:{color:colors.textPrimary,fontSize:14,fontWeight:'700'},action:{color:colors.primary,fontSize:12,fontWeight:'700'},
 status:{color:colors.primary,fontSize:12,fontWeight:'700',marginTop:8},label:{color:colors.textSecondary,fontSize:12,fontWeight:'700',marginTop:12,marginBottom:6},
 scoreRow:{flexDirection:'row',alignItems:'center',gap:10},score:{flex:1,backgroundColor:colors.background,color:colors.textPrimary,borderRadius:8,padding:12,textAlign:'center',fontSize:20,fontWeight:'700'},
 vs:{color:colors.textSecondary,fontWeight:'700'},periodRow:{flexDirection:'row',alignItems:'center',gap:7,marginTop:6},periodLabel:{color:colors.textSecondary,width:32,fontSize:11},
 periodInput:{flex:1,backgroundColor:colors.background,color:colors.textPrimary,borderRadius:7,padding:9,textAlign:'center'},
 addPeriod:{alignSelf:'flex-start',paddingVertical:8},statRow:{flexDirection:'row',alignItems:'center',gap:6,marginTop:6},
 statLabel:{color:colors.textSecondary,fontSize:11,width:100},statInput:{flex:1,backgroundColor:colors.background,color:colors.textPrimary,borderRadius:7,padding:8,textAlign:'center'},
 input:{backgroundColor:colors.background,color:colors.textPrimary,borderWidth:1,borderColor:colors.cardBorder,borderRadius:8,padding:10,marginTop:8},
 multiline:{minHeight:62,textAlignVertical:'top'},secondary:{borderWidth:1,borderColor:colors.primary,borderRadius:8,padding:11,alignItems:'center',marginTop:10},
 primary:{backgroundColor:colors.primary,borderRadius:8,padding:11,alignItems:'center',marginTop:8},buttonText:{color:colors.textPrimary,fontSize:12,fontWeight:'700'},
 finalScore:{color:colors.textPrimary,fontSize:28,fontWeight:'800',marginTop:10},error:{color:colors.error,fontSize:12,marginTop:8}
})
