import React, { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { colors } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import {
    TeamMatch, TeamMatchReport, getTeamMatchReport, createTeamMatchReport,
    updateTeamMatchReport, submitTeamMatchReport, confirmTeamMatchReport,
} from '../api/organizationTeams.api'

type Props = { teamId: string; matches: TeamMatch[]; canManage: boolean; canConfirm: boolean }
export default function TeamMatchReportPanel({ teamId, matches, canManage, canConfirm }: Props) {
    const qc = useQueryClient()
    const { showSuccess, showError, showWarning } = useGlobalAlert()
    const [expanded, setExpanded] = useState<string | null>(null)
    const [home, setHome] = useState(''); const [away, setAway] = useState('')
    const [periods, setPeriods] = useState([{home:'',away:''},{home:'',away:''},{home:'',away:''},{home:'',away:''}])
    const [notes, setNotes] = useState(''); const [officialUrl, setOfficialUrl] = useState('')
    const query = useQuery({ queryKey:['teams',teamId,'matches',expanded,'report'], queryFn:()=>getTeamMatchReport(teamId,expanded as string), enabled:!!expanded, retry:false })
    const report = query.data
    useEffect(() => {
        if (!report) return
        setHome(report.homeScore == null ? '' : String(report.homeScore))
        setAway(report.awayScore == null ? '' : String(report.awayScore))
        setNotes(report.notes || ''); setOfficialUrl(report.officialReportUrl || '')
        setPeriods([1,2,3,4].map(p => {
            const row = report.periodScores?.find(x=>x.period===p)
            return {home: row ? String(row.homeScore) : '', away: row ? String(row.awayScore) : ''}
        }))
    }, [report?.id, report?.status, report?.homeScore, report?.awayScore])
    const refresh = async () => { await qc.invalidateQueries({queryKey:['teams',teamId,'matches',expanded,'report']}); await qc.invalidateQueries({queryKey:['teams',teamId,'matches']}) }
    const payload = (): Partial<TeamMatchReport> => ({
        homeScore: home.trim()==='' ? null : Number(home),
        awayScore: away.trim()==='' ? null : Number(away),
        periodScores: periods.map((p,i)=>({period:i+1,homeScore:p.home===''?0:Number(p.home),awayScore:p.away===''?0:Number(p.away)})),
        notes, officialReportUrl: officialUrl.trim() || null,
    })
    const save = useMutation({ mutationFn:()=>report?.status==='NOT_CREATED'
        ? createTeamMatchReport(teamId,expanded as string,payload())
        : updateTeamMatchReport(teamId,expanded as string,payload()),
        onSuccess:async()=>{await refresh();showSuccess('Referto salvato','La bozza è stata aggiornata.')},
        onError:e=>showError('Salvataggio non riuscito',(e as any)?.response?.data?.message||'Impossibile salvare il referto.') })
    const submit = useMutation({mutationFn:()=>submitTeamMatchReport(teamId,expanded as string),onSuccess:async()=>{await refresh();showSuccess('Referto inviato','Il referto è in attesa di conferma.')},onError:e=>showError('Invio non riuscito',(e as any)?.response?.data?.message||'Impossibile inviare il referto.')})
    const confirm = useMutation({mutationFn:()=>confirmTeamMatchReport(teamId,expanded as string),onSuccess:async()=>{await refresh();showSuccess('Referto confermato','Il risultato è stato confermato.')},onError:e=>showError('Conferma non riuscita',(e as any)?.response?.data?.message||'Impossibile confermare il referto.')})
    const busy = save.isPending || submit.isPending || confirm.isPending
    const editable = canManage && (!report || report.status==='NOT_CREATED' || report.status==='DRAFT')
    return <View style={styles.card}>
        <Text style={styles.title}>Referti e risultati</Text>
        <Text style={styles.hint}>Inserisci il risultato finale e i parziali. L’invio richiede la conferma di un responsabile dell’organizzazione.</Text>
        {matches.filter(m=>m.status!=='CANCELLED').map(match=><View key={match.id} style={styles.match}>
            <TouchableOpacity style={styles.row} onPress={()=>setExpanded(expanded===match.id?null:match.id)}>
                <View style={{flex:1}}><Text style={styles.matchTitle}>{match.opponentName}</Text><Text style={styles.hint}>{new Date(match.startsAt).toLocaleDateString('it-IT')}</Text></View>
                <Text style={styles.action}>{expanded===match.id?'Chiudi':'Apri referto'}</Text>
            </TouchableOpacity>
            {expanded===match.id ? <View>
                {query.isLoading ? <ActivityIndicator color={colors.primary}/> : null}
                {query.isError ? <Text style={styles.error}>Referto non disponibile o accesso non consentito.</Text> : null}
                {report ? <>
                    <Text style={styles.status}>Stato: {report.status==='NOT_CREATED'?'Da compilare':report.status==='DRAFT'?'Bozza':report.status==='SUBMITTED'?'Inviato':'Confermato'}</Text>
                    {editable ? <>
                        <Text style={styles.label}>Risultato finale</Text>
                        <View style={styles.scoreRow}>
                            <TextInput style={styles.score} value={home} onChangeText={setHome} keyboardType="number-pad" placeholder="Casa" placeholderTextColor={colors.textMuted}/>
                            <Text style={styles.vs}>—</Text>
                            <TextInput style={styles.score} value={away} onChangeText={setAway} keyboardType="number-pad" placeholder="Ospiti" placeholderTextColor={colors.textMuted}/>
                        </View>
                        <Text style={styles.label}>Parziali per periodo</Text>
                        {periods.map((p,i)=><View key={i} style={styles.periodRow}>
                            <Text style={styles.periodLabel}>{i<4?'Q'+(i+1):'OT'+(i-3)}</Text>
                            <TextInput style={styles.periodInput} value={p.home} onChangeText={v=>setPeriods(old=>old.map((x,j)=>j===i?{...x,home:v}:x))} keyboardType="number-pad" placeholder="Casa" placeholderTextColor={colors.textMuted}/>
                            <Text style={styles.vs}>—</Text>
                            <TextInput style={styles.periodInput} value={p.away} onChangeText={v=>setPeriods(old=>old.map((x,j)=>j===i?{...x,away:v}:x))} keyboardType="number-pad" placeholder="Ospiti" placeholderTextColor={colors.textMuted}/>
                        </View>)}
                        <Text style={styles.label}>Note e statistiche aggiuntive</Text>
                        <TextInput style={[styles.input,styles.multiline]} multiline value={notes} onChangeText={setNotes} placeholder="Note sul referto" placeholderTextColor={colors.textMuted}/>
                        <TextInput style={styles.input} value={officialUrl} onChangeText={setOfficialUrl} autoCapitalize="none" placeholder="Link al referto ufficiale (facoltativo)" placeholderTextColor={colors.textMuted}/>
                        <TouchableOpacity style={styles.secondary} disabled={busy} onPress={()=>save.mutate()}><Text style={styles.buttonText}>Salva bozza</Text></TouchableOpacity>
                        {report.status==='DRAFT' ? <TouchableOpacity style={styles.primary} disabled={busy} onPress={()=>showWarning('Inviare il referto?','Dopo l’invio non sarà più modificabile.',()=>submit.mutate())}><Text style={styles.buttonText}>Invia per conferma</Text></TouchableOpacity> : null}
                    </> : <>
                        <Text style={styles.finalScore}>{report.homeScore ?? '—'} : {report.awayScore ?? '—'}</Text>
                        {report.periodScores?.map(p=><Text key={p.period} style={styles.hint}>Periodo {p.period}: {p.homeScore} – {p.awayScore}</Text>)}
                        {!!report.notes && <Text style={styles.hint}>{report.notes}</Text>}
                        {!!report.officialReportUrl && <Text style={styles.hint}>Referto ufficiale: {report.officialReportUrl}</Text>}
                    </>}
                    {canConfirm && report.status==='SUBMITTED' ? <TouchableOpacity style={styles.primary} disabled={busy} onPress={()=>showWarning('Confermare il risultato?','La conferma rende ufficiale il referto.',()=>confirm.mutate())}><Text style={styles.buttonText}>Conferma referto</Text></TouchableOpacity> : null}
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
 input:{backgroundColor:colors.background,color:colors.textPrimary,borderWidth:1,borderColor:colors.cardBorder,borderRadius:8,padding:10,marginTop:8},
 multiline:{minHeight:62,textAlignVertical:'top'},secondary:{borderWidth:1,borderColor:colors.primary,borderRadius:8,padding:11,alignItems:'center',marginTop:10},
 primary:{backgroundColor:colors.primary,borderRadius:8,padding:11,alignItems:'center',marginTop:8},buttonText:{color:colors.textPrimary,fontSize:12,fontWeight:'700'},
 finalScore:{color:colors.textPrimary,fontSize:28,fontWeight:'800',marginTop:10},error:{color:colors.error,fontSize:12,marginTop:8}
})
