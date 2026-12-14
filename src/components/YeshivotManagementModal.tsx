import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { Colors } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { Yeshiva } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const YeshivotManagementModal: React.FC<Props> = ({
  visible,
  onClose,
}) => {
  const { yeshivot, upsertYeshiva, deleteYeshiva } = useApp();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [coordinatorName, setCoordinatorName] = useState('');
  const [coordinatorPhone, setCoordinatorPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sortedYeshivot = useMemo(
    () =>
      [...yeshivot].sort((a, b) =>
        a.name.trim().localeCompare(b.name.trim(), 'he')
      ),
    [yeshivot]
  );

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCoordinatorName('');
    setCoordinatorPhone('');
  };

  const startEdit = (y: Yeshiva) => {
    setEditingId(y.id);
    setName(y.name);
    setCoordinatorName(y.coordinatorName || '');
    setCoordinatorPhone(y.coordinatorPhone || '');
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    const trimmedCoord = coordinatorName.trim();
    const trimmedPhone = coordinatorPhone.trim();

    if (!trimmedName) {
      Alert.alert('חסר שם', 'יש להזין שם ישיבה.');
      return;
    }

    try {
      setSubmitting(true);
      await upsertYeshiva({
        id: editingId || undefined,
        name: trimmedName,
        coordinatorName: trimmedCoord,
        coordinatorPhone: trimmedPhone,
      });
      resetForm();
    } catch (err) {
      console.warn('upsertYeshiva error:', err);
      Alert.alert('שגיאה', 'לא ניתן לשמור את פרטי הישיבה כרגע.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (y: Yeshiva) => {
    Alert.alert('מחיקת ישיבה', `למחוק את ישיבת "${y.name}"?`, [
      { text: 'ביטול', style: 'cancel' },
      {
        text: 'מחק',
        style: 'destructive',
        onPress: async () => {
          try {
            setDeletingId(y.id);
            await deleteYeshiva(y.id);
            if (editingId === y.id) {
              resetForm();
            }
          } catch (err) {
            console.warn('deleteYeshiva error:', err);
            Alert.alert('שגיאה', 'לא ניתן למחוק את הישיבה כרגע.');
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>ניהול ישיבות</Text>
            <TouchableOpacity
              onPress={() => {
                resetForm();
                onClose();
              }}
            >
              <Text style={styles.closeText}>סגור ✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.sectionLabel}>
              {editingId ? 'עריכת ישיבה קיימת' : 'הוספת ישיבה חדשה'}
            </Text>

            <Text style={styles.fieldLabel}>שם הישיבה:</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="לדוגמה: ישיבת עטרת ישראל"
              placeholderTextColor={Colors.textMuted}
              textAlign="right"
            />

            <Text style={styles.fieldLabel}>אחראי ישיבה:</Text>
            <TextInput
              style={styles.input}
              value={coordinatorName}
              onChangeText={setCoordinatorName}
              placeholder="אחראי שבושים של הישיבה"
              placeholderTextColor={Colors.textMuted}
              textAlign="right"
            />

            <Text style={styles.fieldLabel}>טלפון אחראי (אופציונלי):</Text>
            <TextInput
              style={styles.input}
              value={coordinatorPhone}
              onChangeText={setCoordinatorPhone}
              keyboardType="phone-pad"
              placeholder="050-0000000"
              placeholderTextColor={Colors.textMuted}
              textAlign="right"
            />

            <View style={styles.formButtonsRow}>
              <TouchableOpacity
                style={[styles.saveBtn, submitting && styles.disabledBtn]}
                disabled={submitting}
                onPress={handleSave}
              >
                <Text style={styles.saveBtnText}>
                  {submitting
                    ? 'שומר...'
                    : editingId
                    ? 'עדכן ישיבה'
                    : 'הוסף ישיבה'}
                </Text>
              </TouchableOpacity>

              {editingId ? (
                <TouchableOpacity style={styles.cancelEditBtn} onPress={resetForm}>
                  <Text style={styles.cancelEditText}>ביטול עריכה</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <Text style={styles.sectionLabel}>
              רשימת ישיבות ({sortedYeshivot.length})
            </Text>

            {sortedYeshivot.length === 0 ? (
              <Text style={styles.emptyText}>אין ישיבות רשומות עדיין.</Text>
            ) : (
              sortedYeshivot.map((y) => (
                <View key={y.id} style={styles.yeshivaCard}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.cardInfo}>
                      <Text style={styles.yeshivaName}>{y.name}</Text>
                      <Text style={styles.yeshivaMeta}>
                        אחראי: {y.coordinatorName || 'לא הוגדר'}
                        {y.coordinatorPhone ? ` • ${y.coordinatorPhone}` : ''}
                      </Text>
                    </View>

                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity
                        style={styles.editChip}
                        onPress={() => startEdit(y)}
                      >
                        <Text style={styles.editChipText}>ערוך</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.deleteChip}
                        disabled={deletingId === y.id}
                        onPress={() => handleDelete(y)}
                      >
                        <Text style={styles.deleteChipText}>
                          {deletingId === y.id ? '...' : 'מחק'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '88%',
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.navy,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.brown,
  },
  formScroll: {
    paddingHorizontal: 16,
  },
  formContent: {
    paddingVertical: 12,
    gap: 8,
    paddingBottom: 28,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.navy,
    marginTop: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.brown,
  },
  input: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: Colors.textDark,
  },
  formButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: Colors.navy,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  cancelEditBtn: {
    backgroundColor: Colors.cardMuted,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 10,
  },
  cancelEditText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.navy,
  },
  disabledBtn: {
    opacity: 0.55,
  },
  emptyText: {
    fontSize: 12,
    color: Colors.textMuted,
    paddingVertical: 8,
  },
  yeshivaCard: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardInfo: {
    flex: 1,
    gap: 2,
  },
  yeshivaName: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.navy,
  },
  yeshivaMeta: {
    fontSize: 11,
    color: Colors.brown,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  editChip: {
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: Colors.gold,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  editChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.brown,
  },
  deleteChip: {
    backgroundColor: Colors.dangerLight,
    borderWidth: 1,
    borderColor: '#f5c2c2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  deleteChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.danger,
  },
});