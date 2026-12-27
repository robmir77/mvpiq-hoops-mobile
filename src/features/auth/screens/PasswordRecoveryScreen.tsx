import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '@/app/navigation/types';
import { requestPasswordReset, resetPassword } from '../api/auth';
import { useGlobalAlert } from '@/shared/context/AlertContext';
import { globalStyles } from '@/shared/theme/globalStyles'
import { colors } from '@/shared/theme/colors';
import { colors } from '@/shared/theme/colors';

type Props = NativeStackScreenProps<AuthStackParamList, 'PasswordRecovery'>;

export default function PasswordRecoveryScreen({ navigation, route }: Props) {
    const [email, setEmail] = useState(route.params?.email || '');
    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [codeRequested, setCodeRequested] = useState(false);
    const [loading, setLoading] = useState(false);
    const { showError, showSuccess } = useGlobalAlert();

    const handleRequest = async () => {
        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail) {
            showError('Email mancante', 'Inserisci l’email associata all’account.');
            return;
        }
        setLoading(true);
        try {
            await requestPasswordReset(normalizedEmail);
            setCodeRequested(true);
            showSuccess('Richiesta inviata', 'Se l’account esiste, riceverai un codice per reimpostare la password.');
        } catch (error: any) {
            showError('Invio non riuscito', error?.message || 'Riprova più tardi.');
        } finally {
            setLoading(false);
        }
    };

    const handleReset = async () => {
        if (!/^\\d{8}$/.test(code) || password.length < 8 || password.length > 128 || password !== confirmPassword) {
            showError('Dati non validi', 'Inserisci il codice a 8 cifre e una nuova password valida (8–128 caratteri). Le password devono coincidere.');
            return;
        }
        setLoading(true);
        try {
            await resetPassword(email.trim().toLowerCase(), code, password);
            showSuccess('Password aggiornata', 'Ora puoi accedere con la nuova password.', () => navigation.navigate('Login'));
        } catch (error: any) {
            showError('Reset non riuscito', error?.message || 'Codice non valido o scaduto.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                <Text style={styles.title}>Recupera password</Text>
                <Text style={styles.subtitle}>Ti invieremo un codice monouso all’indirizzo email associato all’account.</Text>
                <View style={styles.card}>
                    <TextInput style={styles.input} placeholder="Email" placeholderTextColor="#94A3B8"
                        value={email} onChangeText={setEmail} editable={!codeRequested} autoCapitalize="none" keyboardType="email-address" />
                    {!codeRequested ? (
                        <TouchableOpacity style={globalStyles.button} onPress={handleRequest} disabled={loading}>
                            {loading ? <ActivityIndicator color="#fff" /> : <Text style={globalStyles.buttonText}>Invia codice</Text>}
                        </TouchableOpacity>
                    ) : (
                        <>
                            <TextInput style={styles.input} placeholder="Codice a 8 cifre" placeholderTextColor="#94A3B8"
                                value={code} onChangeText={value => setCode(value.replace(/\\D/g, '').slice(0, 8))}
                                keyboardType="number-pad" maxLength={8} />
                            <TextInput style={styles.input} placeholder="Nuova password" placeholderTextColor="#94A3B8"
                                value={password} onChangeText={setPassword} secureTextEntry maxLength={128} />
                            <TextInput style={styles.input} placeholder="Conferma nuova password" placeholderTextColor="#94A3B8"
                                value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry maxLength={128} />
                            <TouchableOpacity style={globalStyles.button} onPress={handleReset} disabled={loading}>
                                {loading ? <ActivityIndicator color="#fff" /> : <Text style={globalStyles.buttonText}>Aggiorna password</Text>}
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.link} onPress={handleRequest} disabled={loading}>
                                <Text style={styles.linkText}>Invia un nuovo codice</Text>
                            </TouchableOpacity>
                        </>
                    )}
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
