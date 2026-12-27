import React,{useState} from 'react'
import {KeyboardAvoidingView,Platform,ScrollView,StyleSheet} from 'react-native'
import {NativeStackScreenProps} from '@react-navigation/native-stack'
import {AuthStackParamList} from '@/app/navigation/types'
import {resendVerification,verifyEmail} from '../api/auth'
import {useGlobalAlert} from '@/shared/context/AlertContext'
import {colors,spacing} from '@/shared/theme/colors'
import {AppButton} from '@/shared/components/AppButton'
import {AppCard} from '@/shared/components/AppCard'
import {AppTextField} from '@/shared/components/AppTextField'
import {ScreenHeader} from '@/shared/components/ScreenHeader'
type Props=NativeStackScreenProps<AuthStackParamList,'VerifyEmail'>
export default function VerifyEmailScreen({navigation,route}:Props){
 const [email,setEmail]=useState(route.params.email);const [code,setCode]=useState('');const [loading,setLoading]=useState(false);const [resending,setResending]=useState(false);const {showError,showSuccess}=useGlobalAlert()
 const handleVerify=async()=>{const normalizedEmail=email.trim().toLowerCase();if(!normalizedEmail||!/^\d{8}$/.test(code)){showError('Dati non validi','Inserisci email e codice di verifica a 8 cifre.');return}setLoading(true);try{await verifyEmail(normalizedEmail,code);showSuccess('Email verificata','Account attivato. Ora puoi accedere.',()=>navigation.navigate('Login'))}catch(error:any){showError('Verifica non riuscita',error?.message||'Codice non valido o scaduto.')}finally{setLoading(false)}}
 const handleResend=async()=>{const normalizedEmail=email.trim().toLowerCase();if(!normalizedEmail){showError('Email mancante','Inserisci l’email usata per la registrazione.');return}setResending(true);try{await resendVerification(normalizedEmail);showSuccess('Richiesta inviata','Se l’account richiede verifica, riceverai un nuovo codice.')}catch(error:any){showError('Invio non riuscito',error?.message||'Riprova più tardi.')}finally{setResending(false)}}
 return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
  <ScreenHeader title="Verifica la tua email" subtitle="Inserisci il codice a 8 cifre ricevuto via email per attivare l’account." align="center"/>
  <AppCard variant="elevated" padding="xl">
   <AppTextField label="Email" placeholder="nome@esempio.it" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email"/>
   <AppTextField label="Codice di verifica" placeholder="Codice a 8 cifre" value={code} onChangeText={v=>setCode(v.replace(/\D/g,'').slice(0,8))} keyboardType="number-pad" maxLength={8}/>
   <AppButton label="Verifica email" onPress={handleVerify} loading={loading}/>
   <AppButton label={resending?'Invio in corso…':'Invia di nuovo il codice'} onPress={handleResend} loading={resending} variant="ghost" size="small"/>
   <AppButton label="Torna al login" onPress={()=>navigation.navigate('Login')} variant="outline"/>
  </AppCard>
 </ScrollView></KeyboardAvoidingView>
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},container:{flexGrow:1,justifyContent:'center',padding:spacing.xl}})
