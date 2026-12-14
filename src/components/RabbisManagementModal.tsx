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
import { Rabbi } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const PRIORITY_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: 'עדיפות גבוהה' },
  { value: 2, label: 'עדיפות בינונית' },
  { value: 3, label: 'עדיפות נמוכה' },
];

export const RabbisManagementModal: React.FC<Props> = ({
  visible,
  onClose,
}) => {
  const { rabbis, assignments, upsertRabbi, deleteRabbi } = useApp();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [availabilityNotes, setAvailabilityNotes] = useState('');
  const [priority, setPriority] = useState<number>(1);
  const [active, setActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sortedRabbis = useMemo(
    () =>
      [...rabbis].sort((a, b) =>
        a.name.trim().localeCompare(b.name.trim(), 'he')
      ),
    [rabbis]
  );

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setAvailabilityNotes('');
    setPriority(1);
    setActive(true);
  };

  const startEdit = (r: Rabbi) => {
    setEditingId(r.id);
    setName(r.name);
    setAvailabilityNotes(r.availabilityNotes || '');
    setPriority(r.priority || 1);
    setActive(r.active !== false);
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert('חסר שם', 'יש להזין את שם הרב.');
      return;
    }

    try {
      setSubmitting(true);
      await upsertRabbi({
        id: editingId || undefined,
        name: trimmedName,
        availabilityNotes: availabilityNotes.trim(),
        priority,
        active,
      });
      resetForm();
    } catch (err) {
      console.warn('upsertRabbi error:', err);
      Alert.alert('שגיאה', 'לא ניתן לשמור את פרטי הרב כרגע.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (r: Rabbi) => {
    Alert.alert('מחיקת רב', `למחוק את הרב ${r.name} מהרשימה?`, [
      { text: 'ביטול', style: 'cancel' },
      {
        text: 'מחק',
        style: 'destructive',
        onPress: async () => {
          try {
            setDeletingId(r.id);
            await deleteRabbi(r.id);
            if (editingId === r.id) {
              resetForm();
            }
          } catch (err) {
            console.warn('deleteRabbi error:', err);
            Alert.alert('שגיאה', 'לא ניתן למחוק את הרב כרגע.');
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
            <Text style={styles.title}>ניהול רבנים בוחנים</Text>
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
              {editingId ? 'עריכת פרטי רב' : 'הוספת רב חדש'}
            </Text>

            <Text style={styles.fieldLabel}>שם הרב:</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="רק השם, בלי הקידומת רב"
              placeholderTextColor={Colors.textMuted}
              textAlign="right"
            />

            <Text style={styles.fieldLabel}>הערות זמינות / הגבלות:</Text>
            <TextInput
              style={styles.input}
              value={availabilityNotes}
              onChangeText={setAvailabilityNotes}
              placeholder="לדוגמה: זמין בימים א׳-ג׳ עד 14:00"
              placeholderTextColor={Colors.textMuted}
              textAlign="right"
            />

            <Text style={styles.fieldLabel}>עדיפות שיבוץ:</Text>
            <View style={styles.priorityRow}>
              {PRIORITY_OPTIONS.map((opt) => {
                const selected = priority === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.priorityChip,
                      selected && styles.priorityChipActive,
                    ]}
                    onPress={() => setPriority(opt.value)}
                  >
                    <Text
                      style={[
                        styles.priorityChipText,
                        selected && styles.priorityChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.activeToggle}
              onPress={() => setActive((prev) => !prev)}
            >
              <Text style={styles.activeToggleText}>
                סטטוס: {active ? 'פעיל לשיבוץ' : 'מושהה / לא פעיל'}
              </Text>
            </TouchableOpacity>

            <View style={styles.formButtonsRow}>
              <TouchableOpacity
                style={[styles.saveBtn, submitting && styles.disabledBtn]}
                disabled={submitting}
                onPress={handleSave}
              >
                <Text style={styles.saveBtnText}>
                  {submitting ? 'שומר...' : editingId ? 'עדכן רב' : 'הוסף רב'}
                </Text>
              </TouchableOpacity>

              {editingId ? (
                <TouchableOpacity style={styles.cancelEditBtn} onPress={resetForm}>
                  <Text style={styles.cancelEditText}>ביטול עריכה</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <Text style={styles.sectionLabel}>
              רשימת רבנים ({sortedRabbis.length})
            </Text>

            {sortedRabbis.length === 0 ? (
              <Text style={styles.emptyText}>אין רבנים רשומים עדיין.</Text>
            ) : (
              sortedRabbis.map((rabbi) => {
                const assignedTotal = assignments
                  .filter((a) => a.rabbiId === rabbi.id)
                  .reduce((sum, a) => sum + a.studentsCount, 0);

                return (
                  <View key={rabbi.id} style={styles.rabbiCard}>
                    <View style={styles.cardTopRow}>
                      <View style={styles.cardInfo}>
                        <Text style={styles.rabbiName}>
                          הרב {rabbi.name}{' '}
                          {rabbi.active === false ? '(לא פעיל)' : ''}
                        </Text>
                        <Text style={styles.rabbiMeta}>
                          עדיפות{' '}
                          {rabbi.priority === 1
                            ? 'גבוהה'
                            : rabbi.priority === 2
                            ? 'בינונית'
                            : 'נמוכה'}{' '}
                          • שובצו: {assignedTotal} תלמידים
                        </Text>
                        {rabbi.availabilityNotes ? (
                          <Text style={styles.rabbiNotes}>
                            {rabbi.availabilityNotes}
                          </Text>
                        ) : null}
                      </View>

                      <View style={styles.cardActionsRow}>
                        <TouchableOpacity
                          style={styles.editChip}
                          onPress={() => startEdit(rabbi)}
                        >
                          <Text style={styles.editChipText}>ערוך</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.deleteChip}
                          disabled={deletingId === rabbi.id}
                          onPress={() => handleDelete(rabbi)}
                        >
                          <Text style={styles.deleteChipText}>
                            {deletingId === rabbi.id ? '...' : 'מחק'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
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
  priorityRow: {
    flexDirection: 'row',
    gap: 6,
  },
  priorityChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  priorityChipActive: {
    backgroundColor: Colors.navy,
    borderColor: Colors.navy,
  },
  priorityChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.navy,
  },
  priorityChipTextActive: {
    color: '#ffffff',
  },
  activeToggle: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  activeToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.navy,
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
  rabbiCard: {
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
  rabbiName: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.navy,
  },
  rabbiMeta: {
    fontSize: 11,
    color: Colors.brown,
  },
  rabbiNotes: {
    fontSize: 11,
    color: Colors.textMuted,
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