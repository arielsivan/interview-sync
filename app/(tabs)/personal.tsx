import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { Colors } from '../../src/theme/colors';
import { useApp } from '../../src/context/AppContext';
import { toISODate } from '../../src/utils/hebrewDate';

function isAssignmentUpcoming(dateISO: string, timeSlot: string, todayISO: string): boolean {
  if (!dateISO) return false;
  if (dateISO > todayISO) return true;
  if (dateISO < todayISO) return false;

  // אם השיבוץ הוא להיום — בודקים אם שעת השיבוץ עוד לא עברה
  const match = /^(\d{1,2}):(\d{2})$/.exec((timeSlot || '').trim());
  if (!match) return true;

  const slotMinutes = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return slotMinutes >= nowMinutes;
}

export default function PersonalScreen() {
  const {
    currentUser,
    yeshivot,
    assignments,
    weekDelegations,
    updateMyName,
    signOutUser,
  } = useApp();

  const [myNameInput, setMyNameInput] = useState(currentUser.name);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setMyNameInput(currentUser.name);
  }, [currentUser.name]);

  const todayISO = useMemo(() => toISODate(new Date()), []);

  const myYeshivot = useMemo(
    () => yeshivot.filter((y) => y.coordinatorId === currentUser.id),
    [yeshivot, currentUser.id]
  );

  const myAssignments = useMemo(
    () =>
      assignments.filter(
        (a) =>
          a.coordinatorId === currentUser.id &&
          isAssignmentUpcoming(a.dateISO, a.timeSlot, todayISO)
      ),
    [assignments, currentUser.id, todayISO]
  );

  const myWeeks = useMemo(
    () => weekDelegations.filter((w) => w.toCoordinatorId === currentUser.id),
    [weekDelegations, currentUser.id]
  );

  const handleSaveName = async () => {
    const clean = myNameInput.trim();
    if (!clean) return;
    if (clean.includes('@')) {
      Alert.alert('שם לא תקין', 'יש להזין שם ולא כתובת אימייל.');
      return;
    }
    await updateMyName(clean);
    Alert.alert('עודכן', 'השם שלך עודכן במערכת.');
  };

  const handleLogout = () => {
    Alert.alert('התנתקות', 'האם להתנתק מהחשבון הנוכחי?', [
      { text: 'ביטול', style: 'cancel' },
      {
        text: 'התנתק',
        style: 'destructive',
        onPress: async () => {
          try {
            setSigningOut(true);
            await signOutUser();
          } catch {
            Alert.alert('שגיאה', 'לא ניתן להתנתק כרגע, נסה שוב.');
          } finally {
            setSigningOut(false);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.mainCard}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>אזור אישי — {currentUser.name}</Text>

          <TouchableOpacity
            style={[styles.logoutBtn, signingOut && styles.disabledBtn]}
            disabled={signingOut}
            onPress={handleLogout}
          >
            <Text style={styles.logoutBtnText}>
              {signingOut ? 'מתנתק...' : 'התנתקות'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* עדכון שם המשתמש המחובר */}
        <View style={styles.nameBox}>
          <Text style={styles.label}>השם שלי במערכת:</Text>
          <View style={styles.nameRow}>
            <TextInput
              style={styles.nameInput}
              value={myNameInput}
              onChangeText={setMyNameInput}
              placeholder="הזן שם מלא..."
              placeholderTextColor={Colors.textMuted}
              textAlign="right"
            />
            <TouchableOpacity style={styles.saveNameBtn} onPress={handleSaveName}>
              <Text style={styles.saveNameBtnText}>שמור שם</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ישיבות באחריותי */}
        <View style={[styles.subCard, { borderEndColor: Colors.gold }]}>
          <Text style={styles.subCardTitle}>
            ישיבות באחריותי ({myYeshivot.length})
          </Text>
          {myYeshivot.length === 0 ? (
            <Text style={styles.mutedText}>אין ישיבות באחריותך.</Text>
          ) : (
            myYeshivot.map((y) => (
              <View key={y.id} style={styles.itemRow}>
                <View>
                  <Text style={styles.itemMain}>{y.name}</Text>
                  <Text style={styles.itemSub}>
                    אחראי ישיבה: {y.coordinatorName || '—'}
                    {y.coordinatorPhone ? ` • ${y.coordinatorPhone}` : ''}
                  </Text>
                </View>
                {typeof y.targetStudents === 'number' && y.targetStudents > 0 ? (
                  <Text style={styles.itemSub}>{y.targetStudents} תלמידים</Text>
                ) : null}
              </View>
            ))
          )}
        </View>

        {/* שבועות באחריותי */}
        <View style={[styles.subCard, { borderEndColor: Colors.navy }]}>
          <Text style={styles.subCardTitle}>
            שבועות באחריותי ({myWeeks.length})
          </Text>
          {myWeeks.length === 0 ? (
            <Text style={styles.mutedText}>אין שבועות באחריותך.</Text>
          ) : (
            myWeeks.map((w) => (
              <View key={w.id} style={styles.itemRow}>
                <Text style={styles.itemMain}>{w.weekLabel}</Text>
              </View>
            ))
          )}
        </View>

        {/* שיבוצים באחריותי שעוד לא עבר זמנם */}
        <View style={styles.subCard}>
          <Text style={styles.subCardTitle}>
            שיבוצים באחריותי ({myAssignments.length})
          </Text>
          {myAssignments.length === 0 ? (
            <Text style={styles.mutedText}>אין שיבוצים עתידיים באחריותך.</Text>
          ) : (
            myAssignments.map((a) => (
              <View key={a.id} style={styles.assignmentPillRow}>
                <Text style={styles.itemMain}>{a.yeshivaName}</Text>
                <Text style={styles.itemSub}>
                  {a.hebrewDateStr} • {a.timeSlot}
                </Text>
                <View style={styles.countCircle}>
                  <Text style={styles.countCircleText}>{a.studentsCount}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 12 },
  mainCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: { fontSize: 16, fontWeight: '800', color: Colors.navy, flex: 1 },
  logoutBtn: {
    backgroundColor: Colors.dangerLight,
    borderWidth: 1,
    borderColor: '#f5c2c2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  logoutBtnText: {
    color: Colors.danger,
    fontSize: 12,
    fontWeight: '800',
  },
  disabledBtn: { opacity: 0.6 },
  label: { fontSize: 12, fontWeight: '700', color: Colors.navy },
  nameBox: {
    backgroundColor: Colors.background,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  nameRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  nameInput: {
    flex: 1,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: Colors.textDark,
  },
  saveNameBtn: {
    backgroundColor: Colors.navy,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveNameBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  subCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    borderEndWidth: 4,
    borderEndColor: Colors.border,
    gap: 8,
  },
  subCardTitle: { fontSize: 14, fontWeight: '800', color: Colors.navy },
  mutedText: { fontSize: 12, color: Colors.textMuted },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  assignmentPillRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  itemMain: { fontSize: 13, fontWeight: '800', color: Colors.navy },
  itemSub: { fontSize: 12, color: Colors.brown },
  countCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.cardMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countCircleText: { fontSize: 11, fontWeight: '800', color: Colors.brown },
});