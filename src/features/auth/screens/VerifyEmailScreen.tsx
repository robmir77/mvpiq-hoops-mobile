import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '@/app/navigation/types';
import { resendVerification, verifyEmail } from '../api/auth';
import { useGlobalAlert } from '@/shared/context/AlertContext';
import { globalStyles } from '@/shared/theme/globalStyles'
import { colors } from '@/shared/theme/colors';
import { colors } from '@/shared/theme/colors';

type Props = NativeStackScreenProps<AuthStackParamList, 'VerifyEmail'>;

export default function VerifyEmailScreen({ navigation, route }: Props) {
    const [email, setEmail] = useState(route.params.email);
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const { showError, showSuccess } = useGlobalAlert();

    const handleVerify = async () => {
        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail || !/^\\d{8}$/.test(code)) {
            showError('Dati non validi', 'Inserisci email e codice di verifica a 8 cifre.');
            return;
        }
        setLoading(true);
        try {
            await verifyEmail(normalizedEmail, code);
            showSuccess('Email verificata', 'Account attivato. Ora puoi accedere.', () => navigation.navigate('Login'));
        } catch (error: any) {
            showError('Verifica non riuscita', error?.message || 'Codice non valido o scaduto.');
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail) {
            showError('Email mancante', 'Inserisci l’email usata per la registrazione.');
            return;
        }
        setResending(true);
        try {
            await resendVerification(normalizedEmail);
            showSuccess('Richiesta inviata', 'Se l’account richiede verifica, riceverai un nuovo codice.');
        } catch (error: any) {
            showError('Invio non riuscito', error?.message || 'Riprova più tardi.');
        } finally {
            setResending(false);
        }
    };

    return (
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                <Text style={styles.title}>Verifica la tua email</Text>
                <Text style={styles.subtitle}>Inserisci il codice a 8 cifre ricevuto via email per attivare l’account.</Text>
                <View style={styles.card}>
                    <TextInput style={styles.input} placeholder="Email" placeholderTextColor="#94A3B8"
                        value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
                    <TextInput style={styles.input} placeholder="Codice a 8 cifre" placeholderTextColor="#94A3B8"
                        value={code} onChangeText={value => setCode(value.replace(/\\D/g, '').slice(0, 8))}
                        keyboardType="number-pad" maxLength={8} />
                    <TouchableOpacity style={globalStyles.button} onPress={handleVerify} disabled={loading}>
                        {loading ? <ActivityIndicator color="#fff" /> : <Text style={globalStyles.buttonText}>Verifica email</Text>}
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.link} onPress={handleResend} disabled={resending}>
                        <Text style={styles.linkText}>{resending ? 'Invio...' : 'Invia di nuovo il codice'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.link} onPress={() => navigation.navigate('Login')}>
                        <Text style={styles.linkText}>Torna al login</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    container: { flexGrow: 1, justifyContent: 'center', padding: 24 },
    title: { color: colors.textPrimary, fontSize: 26, fontWeight: '700', textAlign: 'center' },
    subtitle: { color: colors.textSecondary, fontSize: 14, textAlign: 'center', marginTop: 12, marginBottom: 24 },
    card: { backgroundColor: colors.cardElevated, padding: 24, borderRadius: 20 },
    input: { backgroundColor: colors.cardBorder, borderRadius: 12, padding: 14, color: colors.textPrimary, marginBottom: 16 },
    link: { marginTop: 18, alignItems: 'center' },
    linkText: { color: '#F97316', fontSize: 14, fontWeight: '500' },
});
