import React,{useState} from 'react'
import {KeyboardAvoidingView,Platform,ScrollView,StyleSheet} from 'react-native'
import {NativeStackScreenProps} from '@react-navigation/native-stack'
import {AuthStackParamList} from '@/app/navigation/types'
import {requestPasswordReset,resetPassword} from '../api/auth'
import {useGlobalAlert} from '@/shared/context/AlertContext'
import {colors,spacing} from '@/shared/theme/colors'
import {AppButton} from '@/shared/components/AppButton'
import {AppCard} from '@/shared/components/AppCard'
import {AppTextField} from '@/shared/components/AppTextField'
import {ScreenHeader} from '@/shared/components/ScreenHeader'
type Props=NativeStackScreenProps<AuthStackParamList,'PasswordRecovery'>
export default function PasswordRecoveryScreen({navigation,route}:Props){
 const [email,setEmail]=useState(route.params?.email||'');const [code,setCode]=useState('');const [password,setPassword]=useState('');const [confirmPassword,setConfirmPassword]=useState('');const [codeRequested,setCodeRequested]=useState(false);const [loading,setLoading]=useState(false);const {showError,showSuccess}=useGlobalAlert()
 const handleRequest=async()=>{const normalizedEmail=email.trim().toLowerCase();if(!normalizedEmail){showError('Email mancante','Inserisci l’email associata all’account.');return}setLoading(true);try{await requestPasswordReset(normalizedEmail);setCodeRequested(true);showSuccess('Richiesta inviata','Se l’account esiste, riceverai un codice per reimpostare la password.')}catch(error:any){showError('Invio non riuscito',error?.message||'Riprova più tardi.')}finally{setLoading(false)}}
 const handleReset=async()=>{if(!/^\d{8}$/.test(code)||password.length<8||password.length>128||password!==confirmPassword){showError('Dati non validi','Inserisci il codice a 8 cifre e una nuova password valida (8–128 caratteri). Le password devono coincidere.');return}setLoading(true);try{await resetPassword(email.trim().toLowerCase(),code,password);showSuccess('Password aggiornata','Ora puoi accedere con la nuova password.',()=>navigation.navigate('Login'))}catch(error:any){showError('Reset non riuscito',error?.message||'Codice non valido o scaduto.')}finally{setLoading(false)}}
 return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
  <ScreenHeader title="Recupera password" subtitle="Ti invieremo un codice monouso all’indirizzo email associato all’account." align="center"/>
  <AppCard variant="elevated" padding="xl">
   <AppTextField label="Email" placeholder="nome@esempio.it" value={email} onChangeText={setEmail} editable={!codeRequested} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email"/>
   {!codeRequested?<AppButton label="Invia codice" onPress={handleRequest} loading={loading}/>:<>
    <AppTextField label="Codice di verifica" placeholder="Codice a 8 cifre" value={code} onChangeText={v=>setCode(v.replace(/\D/g,'').slice(0,8))} keyboardType="number-pad" maxLength={8}/>
    <AppTextField label="Nuova password" placeholder="Inserisci la nuova password" value={password} onChangeText={setPassword} secureTextEntry maxLength={128} autoComplete="new-password"/>
    <AppTextField label="Conferma password" placeholder="Ripeti la nuova password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry maxLength={128} autoComplete="new-password"/>
    <AppButton label="Aggiorna password" onPress={handleReset} loading={loading}/>
    <AppButton label="Invia un nuovo codice" onPress={handleRequest} loading={loading} variant="ghost" size="small"/>
   </>}
   <AppButton label="Torna al login" onPress={()=>navigation.navigate('Login')} variant="outline"/>
  </AppCard>
 </ScrollView></KeyboardAvoidingView>
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},container:{flexGrow:1,justifyContent:'center',padding:spacing.xl}})
