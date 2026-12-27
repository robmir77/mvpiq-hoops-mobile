import React from 'react'
import { StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native'
import { colors, radii, spacing, typography } from '@/shared/theme/colors'
interface AppTextFieldProps extends Omit<TextInputProps,'style'> { label?:string; hint?:string; error?:string; rightAccessory?:React.ReactNode; containerStyle?:StyleProp<ViewStyle>; inputStyle?:StyleProp<TextStyle> }
export const AppTextField:React.FC<AppTextFieldProps>=({label,hint,error,rightAccessory,containerStyle,inputStyle,...inputProps})=>(
 <View style={[styles.container,containerStyle]}>
  {label?<Text style={styles.label}>{label}</Text>:null}
  <View style={[styles.inputShell,error?styles.inputError:null,inputProps.editable===false?styles.inputDisabled:null]}>
   <TextInput {...inputProps} placeholderTextColor={inputProps.placeholderTextColor||colors.textMuted} selectionColor={colors.primary} style={[styles.input,inputStyle,rightAccessory?styles.inputWithAccessory:null]}/>
   {rightAccessory?<View style={styles.accessory}>{rightAccessory}</View>:null}
  </View>
  {error?<Text accessibilityRole="alert" style={styles.error}>{error}</Text>:null}
  {!error&&hint?<Text style={styles.hint}>{hint}</Text>:null}
 </View>
)
const styles=StyleSheet.create({
 container:{width:'100%',marginBottom:spacing.md},label:{color:colors.textSecondary,fontSize:typography.bodySmall,fontWeight:'600',marginBottom:spacing.xs},
 inputShell:{minHeight:50,flexDirection:'row',alignItems:'center',backgroundColor:colors.surface,borderColor:colors.cardBorder,borderWidth:1,borderRadius:radii.md},
 inputError:{borderColor:colors.error},inputDisabled:{opacity:0.6},
 input:{flex:1,minHeight:48,color:colors.textPrimary,fontSize:typography.body,paddingHorizontal:spacing.md,paddingVertical:spacing.sm},
 inputWithAccessory:{paddingRight:spacing.xs},accessory:{paddingHorizontal:spacing.md,justifyContent:'center',alignItems:'center'},
 hint:{color:colors.textMuted,fontSize:typography.caption,lineHeight:18,marginTop:spacing.xs},error:{color:colors.error,fontSize:typography.caption,lineHeight:18,marginTop:spacing.xs},
})
