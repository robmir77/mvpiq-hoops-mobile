import React, { useState, useContext } from 'react'
import { Text, StyleSheet, Image, KeyboardAvoidingView, Platform, TouchableOpacity, ScrollView } from 'react-native'
import { login } from '../api/auth'
import { saveAuth } from '@/shared/storage/authStorage'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AuthStackParamList } from '@/app/navigation/types'
import appConfig from '../../../../app.json'
import { colors, spacing } from '@/shared/theme/colors'
import { AppButton } from '@/shared/components/AppButton'
import { AppCard } from '@/shared/components/AppCard'
import { AppTextField } from '@/shared/components/AppTextField'
import { ScreenHeader } from '@/shared/components/ScreenHeader'
type Props=NativeStackScreenProps<AuthStackParamList,'Login'>
const LoginScreen=({navigation}:Props)=>{
 const auth=useContext(AuthContext); if(!auth)return null
 const {setUser}=auth; const {showError}=useGlobalAlert()
 const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [loading,setLoading]=useState(false); const [showPassword,setShowPassword]=useState(false)
 const handleLogin=async()=>{
  if(!email.trim()||!password){showError('Errore','Compila tutti i campi');return}
  setLoading(true)
  try{const userData=await login(email.trim().toLowerCase(),password);const token=userData?.token;if(!token)throw new Error('Token non ricevuto dal server');await saveAuth(token,userData);setUser(userData)}
  catch(error:any){showError('Errore',error?.message||'Email o password non corretti')}
  finally{setLoading(false)}
 }
 return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS==='ios'?'padding':undefined}>
  <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
   <Image source={require('../../../../assets/logo.png')} style={styles.logo} resizeMode="contain"/>
   <ScreenHeader title="Bentornato" subtitle="Accedi per continuare la tua crescita" align="center"/>
   <AppCard variant="elevated" padding="xl">
    <AppTextField label="Email" placeholder="nome@esempio.it" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" returnKeyType="next"/>
    <AppTextField label="Password" placeholder="Inserisci la password" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoComplete="current-password" returnKeyType="go" onSubmitEditing={handleLogin} rightAccessory={<TouchableOpacity accessibilityRole="button" accessibilityLabel={showPassword?'Nascondi password':'Mostra password'} onPress={()=>setShowPassword(v=>!v)}><Text style={styles.eyeText}>{showPassword?'🙈':'👁️'}</Text></TouchableOpacity>}/>
    <AppButton label="Accedi" onPress={handleLogin} loading={loading}/>
    <AppButton label="Password dimenticata?" onPress={()=>navigation.navigate('PasswordRecovery',{email:email.trim().toLowerCase()})} variant="ghost" size="small"/>
    <AppButton label="Devi verificare la tua email?" onPress={()=>navigation.navigate('VerifyEmail',{email:email.trim().toLowerCase()})} variant="ghost" size="small"/>
    <AppButton label="Non hai un account? Creane uno" onPress={()=>navigation.navigate('Register')} variant="outline"/>
   </AppCard>
   <Text style={styles.versionText}>Versione {appConfig.expo.version} (build {appConfig.expo.android.versionCode})</Text>
  </ScrollView>
 </KeyboardAvoidingView>
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},container:{flexGrow:1,justifyContent:'center',padding:spacing.xl},logo:{width:120,height:120,alignSelf:'center',marginBottom:spacing.xl},eyeText:{fontSize:18,color:colors.textSecondary},versionText:{color:colors.textMuted,fontSize:11,textAlign:'center',marginTop:spacing.lg}})
export default LoginScreen
