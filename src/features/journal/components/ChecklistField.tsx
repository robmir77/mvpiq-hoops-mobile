import React, { useState } from 'react'
import {
    View,
    Text,
    TextInput,
    Switch,
    TouchableOpacity,
    StyleSheet,
    Modal,
    ScrollView,
    Platform,
} from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { ChecklistTemplateItem, ChecklistTemplateItemOption } from '../types/journal.types'

type Props = {
    item: ChecklistTemplateItem
    value: any
    onChange: (val: any) => void
    dynamicOptions?: ChecklistTemplateItemOption[]
}

export function ChecklistField({ item, value, onChange, dynamicOptions }: Props) {
    const [showComboBox, setShowComboBox] = useState(false)
    const [showMultiSelectModal, setShowMultiSelectModal] = useState(false)
    const [showDatePicker, setShowDatePicker] = useState(false)
    const [draftDate, setDraftDate] = useState(() => new Date())

    const openDatePicker = () => {
        if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
            const [year, month, day] = value.split('-').map(Number)
            const parsed = new Date(year, month - 1, day, 12)
            setDraftDate(Number.isNaN(parsed.getTime()) ? new Date() : parsed)
        } else {
            setDraftDate(new Date())
        }
        setShowDatePicker(true)
    }

    const formatDateValue = (date: Date) =>
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

    const formatDateLabel = (dateValue: string) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) return dateValue
        const [year, month, day] = dateValue.split('-').map(Number)
        const parsed = new Date(year, month - 1, day, 12)
        return Number.isNaN(parsed.getTime()) ? dateValue : parsed.toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' })
    }

    const handleMultiSelectToggle = (valueCode: string) => {
        const currentValues = value || []
        if (currentValues.includes(valueCode)) {
            onChange(currentValues.filter((v: string) => v !== valueCode))
        } else {
            onChange([...currentValues, valueCode])
        }
    }

    // Use dynamic options if selectSource is not STATIC, otherwise use static options
    const options = item.selectSource && item.selectSource !== 'STATIC'
        ? dynamicOptions || []
        : item.options || []

    const getSelectedLabel = () => {
        if (item.dataType === 'SELECT') {
            const selectedOption = options.find(opt => opt.valueCode === value)
            return selectedOption?.valueLabel || 'Seleziona...'
        }
        return 'Seleziona...'
    }

    const getMultiSelectLabel = () => {
        const selectedValues = value || []
        if (selectedValues.length === 0) return 'Seleziona...'
        if (selectedValues.length === 1) {
            const opt = options.find(o => o.valueCode === selectedValues[0])
            return opt?.valueLabel || 'Seleziona...'
        }
        return `${selectedValues.length} selezionati`
    }

    return (
        <View style={styles.container}>
            <Text style={styles.label}>
                {item.label} {item.isRequired ? '*' : ''}
            </Text>

            {item.dataType === 'BOOLEAN' && (
                <Switch value={!!value} onValueChange={onChange} accessibilityLabel={item.label} accessibilityHint="Attiva o disattiva questo campo." />
            )}

            {item.dataType === 'NUMBER' && (
                <View style={styles.numberContainer}>
                    <TouchableOpacity
                        style={styles.numberButton}
                        onPress={() => onChange((value || 0) - 1)} accessibilityRole="button" accessibilityLabel={`Diminuisci ${item.label}`}
                    >
                        <Text style={styles.numberButtonText}>−</Text>
                    </TouchableOpacity>
                    <TextInput
                        style={styles.numberInput}
                        keyboardType="numeric"
                        value={value?.toString() ?? ''}
                        onChangeText={(t) => onChange(t ? Number(t) : null)}
                        accessibilityLabel={item.label}
                    />
                    <TouchableOpacity
                        style={styles.numberButton}
                        onPress={() => onChange((value || 0) + 1)} accessibilityRole="button" accessibilityLabel={`Aumenta ${item.label}`}
                    >
                        <Text style={styles.numberButtonText}>+</Text>
                    </TouchableOpacity>
                </View>
            )}

            {item.dataType === 'TEXT' && (
                <TextInput
                    style={[styles.input, { height: 80 }]}
                    multiline
                    value={value ?? ''}
                    onChangeText={onChange}
                    accessibilityLabel={item.label}
                />
            )}

            {item.dataType === 'DATE' && (
                <View>
                    <TouchableOpacity
                        style={styles.input}
                        onPress={openDatePicker}
                        accessibilityRole="button"
                        accessibilityLabel={item.label + ', ' + (value ? formatDateLabel(value) : 'nessuna data selezionata')}
                        accessibilityHint="Apre il calendario per selezionare la data."
                    >
                        <Text style={{ color: value ? '#FFFFFF' : '#94A3B8', fontSize: 16 }}>
                            {value ? formatDateLabel(value) : 'Seleziona una data'}
                        </Text>
                    </TouchableOpacity>
                    {showDatePicker && Platform.OS === 'ios' && (
                        <View style={styles.datePickerContainer}>
                            <DateTimePicker
                                value={draftDate}
                                mode="date"
                                display="spinner"
                                onChange={(_, date) => { if (date) setDraftDate(date) }}
                                accessibilityLabel={item.label}
                            />
                            <View style={styles.datePickerActions}>
                                <TouchableOpacity onPress={() => setShowDatePicker(false)} accessibilityRole="button">
                                    <Text style={styles.datePickerCancel}>Annulla</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => { onChange(formatDateValue(draftDate)); setShowDatePicker(false) }} accessibilityRole="button">
                                    <Text style={styles.datePickerConfirm}>Conferma</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                    {showDatePicker && Platform.OS !== 'ios' && (
                        <DateTimePicker
                            value={draftDate}
                            mode="date"
                            display="calendar"
                            onChange={(event, date) => {
                                setShowDatePicker(false)
                                if (event.type !== 'dismissed' && date) onChange(formatDateValue(date))
                            }}
                            accessibilityLabel={item.label}
                        />
                    )}
                </View>
            )}

            {item.dataType === 'SELECT' && (
                <>
                    <TouchableOpacity
                        style={styles.comboBoxButton}
                        onPress={() => setShowComboBox(true)}
                        accessibilityRole="button"
                        accessibilityLabel={item.label + ", " + getSelectedLabel()}
                        accessibilityHint="Apre l’elenco delle opzioni."
                        accessibilityState={{ expanded: showComboBox }}
                    >
                        <Text style={styles.comboBoxText}>
                            {getSelectedLabel()}
                        </Text>
                        <Text style={styles.comboBoxArrow}>▼</Text>
                    </TouchableOpacity>

                    <Modal
                        visible={showComboBox}
                        transparent
                        animationType="fade"
                        onRequestClose={() => setShowComboBox(false)}
                    >
                        <View style={styles.modalOverlay}>
                            <View style={styles.modalContent}>
                                <Text style={styles.modalTitle}>{item.label}</Text>
                                <ScrollView style={styles.optionsList}>
                                    {options?.map((opt) => (
                                        <TouchableOpacity
                                            key={opt.valueCode}
                                            style={[
                                                styles.modalOption,
                                                value === opt.valueCode && styles.modalOptionSelected
                                            ]}
                                            accessibilityRole="radio"
                                            accessibilityLabel={opt.valueLabel}
                                            accessibilityState={{ selected: value === opt.valueCode }}
                                            onPress={() => {
                                                onChange(opt.valueCode)
                                                setShowComboBox(false)
                                            }}
                                        >
                                            <Text style={[
                                                styles.modalOptionText,
                                                value === opt.valueCode && styles.modalOptionTextSelected
                                            ]}>
                                                {opt.valueLabel}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                                <TouchableOpacity
                                    style={styles.modalCloseButton}
                                    onPress={() => setShowComboBox(false)}
                                >
                                    <Text style={styles.modalCloseButtonText}>Chiudi</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </Modal>
                </>
            )}

            {item.dataType === 'MULTI_SELECT' && (
                <>
                    <TouchableOpacity
                        style={styles.comboBoxButton}
                        onPress={() => setShowMultiSelectModal(true)}
                        accessibilityRole="button"
                        accessibilityLabel={item.label + ", " + getMultiSelectLabel()}
                        accessibilityHint="Apre l’elenco delle opzioni selezionabili."
                        accessibilityState={{ expanded: showMultiSelectModal }}
                    >
                        <Text style={styles.comboBoxText}>
                            {getMultiSelectLabel()}
                        </Text>
                        <Text style={styles.comboBoxArrow}>▼</Text>
                    </TouchableOpacity>

                    <Modal
                        visible={showMultiSelectModal}
                        transparent
                        animationType="fade"
                        onRequestClose={() => setShowMultiSelectModal(false)}
                    >
                        <View style={styles.modalOverlay}>
                            <View style={styles.modalContent}>
                                <Text style={styles.modalTitle}>{item.label}</Text>
                                <ScrollView style={styles.optionsList}>
                                    {options?.map((opt) => {
                                        const isSelected = (value || []).includes(opt.valueCode)
                                        return (
                                            <TouchableOpacity
                                                key={opt.valueCode}
                                                style={[
                                                    styles.modalOption,
                                                    isSelected && styles.modalOptionSelected
                                                ]}
                                                accessibilityRole="checkbox"
                                                accessibilityLabel={opt.valueLabel}
                                                accessibilityState={{ checked: isSelected }}
                                                onPress={() => handleMultiSelectToggle(opt.valueCode)}
                                            >
                                                <View style={styles.multiSelectRow}>
                                                    <Text style={[
                                                        styles.multiSelectCheckbox,
                                                        isSelected && styles.multiSelectCheckboxSelected
                                                    ]}>
                                                        {isSelected ? '☑️' : '☐'}
                                                    </Text>
                                                    <Text style={[
                                                        styles.modalOptionText,
                                                        isSelected && styles.modalOptionTextSelected
                                                    ]}>
                                                        {opt.valueLabel}
                                                    </Text>
                                                </View>
                                            </TouchableOpacity>
                                        )
                                    })}
                                </ScrollView>
                                <TouchableOpacity
                                    style={styles.modalCloseButton}
                                    onPress={() => setShowMultiSelectModal(false)}
                                >
                                    <Text style={styles.modalCloseButtonText}>Chiudi</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </Modal>
                </>
            )}
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        marginBottom: 20,
    },
    label: {
        color: 'white',
        marginBottom: 8,
        fontWeight: 'bold',
    },
    input: {
        backgroundColor: '#121826',
        color: 'white',
        padding: 10,
        borderRadius: 8,
    },
    datePickerContainer: {
        backgroundColor: '#121826',
        borderRadius: 8,
        marginTop: 8,
        padding: 8,
    },
    datePickerActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    datePickerCancel: { color: '#CBD5E1', fontWeight: '600' },
    datePickerConfirm: { color: '#ff8c00', fontWeight: '700' },
    numberContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    numberButton: {
        backgroundColor: '#ff8c00',
        width: 44,
        height: 44,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    numberButtonText: {
        color: 'white',
        fontSize: 20,
        fontWeight: 'bold',
    },
    numberInput: {
        backgroundColor: '#121826',
        color: 'white',
        padding: 10,
        borderRadius: 8,
        flex: 1,
        textAlign: 'center',
        fontSize: 16,
    },
    comboBoxButton: {
        backgroundColor: '#121826',
        padding: 12,
        borderRadius: 8,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    comboBoxText: {
        color: 'white',
        fontSize: 16,
    },
    comboBoxArrow: {
        color: '#ff8c00',
        fontSize: 12,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20,
    },
    modalContent: {
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        width: '100%',
        maxWidth: 400,
        maxHeight: 400,
        borderWidth: 2,
        borderColor: '#ff8c00',
    },
    modalTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: 'bold',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#333',
    },
    optionsList: {
        maxHeight: 300,
    },
    modalOption: {
        padding: 14,
        borderBottomWidth: 1,
        borderBottomColor: '#333',
    },
    modalOptionSelected: {
        backgroundColor: '#ff8c00',
    },
    modalOptionText: {
        color: 'white',
        fontSize: 16,
    },
    modalOptionTextSelected: {
        fontWeight: 'bold',
    },
    modalCloseButton: {
        backgroundColor: '#ff8c00',
        padding: 16,
        alignItems: 'center',
        borderBottomLeftRadius: 14,
        borderBottomRightRadius: 14,
    },
    modalCloseButtonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: 'bold',
    },
    multiSelectRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    multiSelectCheckbox: {
        fontSize: 20,
        color: '#94A3B8',
    },
    multiSelectCheckboxSelected: {
        color: '#ff8c00',
    },
    option: {
        paddingVertical: 6,
    },
})