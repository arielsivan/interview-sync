import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { Colors } from "../../src/theme/colors";
import { useApp } from "../../src/context/AppContext";
import {
  getSundayOfWeek,
  getWorkWeekDays,
  getWeekRangeTitle,
  toISODate,
} from "../../src/utils/hebrewDate";
import { ExamRequest, Assignment } from "../../src/types";
import { YeshivotManagementModal } from "../../src/components/YeshivotManagementModal";
import { RabbisManagementModal } from "../../src/components/RabbisManagementModal";
import { YeshivaSelector } from "../../src/components/YeshivaSelector";

const OFFSET_MIN = -12;
const OFFSET_MAX = 40;

/** מחזיר את ה-offset של השבוע שבו נמצא התאריך (כדי להציג אותו בעריכה) */
function weekOffsetForISO(iso: string): number {
  let best = 0;
  for (let off = OFFSET_MIN; off <= OFFSET_MAX; off++) {
    if (toISODate(getSundayOfWeek(new Date(), off)) <= iso) best = off;
  }
  return best;
}

/** בונה סיכום ימים שנשמר בבקשה (לדוגמה: "ג׳ י״ג, ד׳ י״ד") */
function buildDaysSummary(isos: string[]): string {
  const labels = new Map<string, string>();
  for (let off = OFFSET_MIN; off <= OFFSET_MAX; off++) {
    getWorkWeekDays(getSundayOfWeek(new Date(), off)).forEach((d) => {
      labels.set(d.iso, `${d.dayLabel} ${d.hebrewDayNum}`);
    });
  }
  return isos.map((iso) => labels.get(iso) || iso).join(", ");
}

/** מפה מתאריך (ISO) לשם היום בלבד (לדוגמה "ג׳"), להצגה ב"בקשות קיימות" */
function buildDayNameMap(): Map<string, string> {
  const names = new Map<string, string>();
  for (let off = OFFSET_MIN; off <= OFFSET_MAX; off++) {
    getWorkWeekDays(getSundayOfWeek(new Date(), off)).forEach((d) => {
      names.set(d.iso, d.dayLabel);
    });
  }
  return names;
}

type RequestSlot = {
  id: string;
  raw: ExamRequest;
  studentsCount: number;
  allDays: string[];
  futureDays: string[];
  daysLabel: string;
  assigned: number;
  assignments: Assignment[];
};

type YeshivaGroup = {
  yeshivaId: string;
  yeshivaName: string;
  activeDaysCount: number;
  slots: RequestSlot[];
  allAssignments: Assignment[];
};

export default function RequestsScreen() {
  const router = useRouter();
  const {
    yeshivot,
    rabbis,
    examRequests,
    assignments,
    addExamRequest,
    deleteExamRequest,
  } = useApp();

  // ב-RN חדש טיפוס ה-ref של ScrollView לא נחשף בשם נוח, לכן any
  const scrollRef = useRef<any>(null);
  const formYRef = useRef(0);

  const [selectedYeshivaId, setSelectedYeshivaId] = useState("");
  const [studentsCount, setStudentsCount] = useState("10");
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDaysISO, setSelectedDaysISO] = useState<string[]>([]);
  const [yeshivotModalVisible, setYeshivotModalVisible] = useState(false);
  const [rabbisModalVisible, setRabbisModalVisible] = useState(false);
  const [deletingRequestId, setDeletingRequestId] = useState<string | null>(
    null,
  );

  // עריכת בקשה קיימת
  const [editingRequest, setEditingRequest] = useState<ExamRequest | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  const todayISO = useMemo(() => toISODate(new Date()), []);
  const dayNameMap = useMemo(() => buildDayNameMap(), []);

  const currentSunday = useMemo(
    () => getSundayOfWeek(new Date(), weekOffset),
    [weekOffset],
  );
  const nextSunday = useMemo(
    () => getSundayOfWeek(new Date(), weekOffset + 1),
    [weekOffset],
  );

  const week1Days = useMemo(
    () => getWorkWeekDays(currentSunday),
    [currentSunday],
  );
  const week2Days = useMemo(() => getWorkWeekDays(nextSunday), [nextSunday]);

  // בקשות קיימות: מאוחדות לפי ישיבה, כל בקשה בנפרד ובסדר כרונולוגי,
  // ולכל בקשה השיבוצים (והרבנים) שלה
  const groupedUpcomingRequests = useMemo(() => {
    const byYeshiva = new Map<
      string,
      { yeshivaId: string; yeshivaName: string; slots: RequestSlot[] }
    >();

    for (const req of examRequests) {
      if (!Array.isArray(req.selectedDaysISO)) continue;

      const allDays = [...req.selectedDaysISO].sort();
      const futureDays = allDays.filter((d) => d >= todayISO);
      if (futureDays.length === 0) continue;

      const groupKey = req.yeshivaId || req.yeshivaName;
      if (!byYeshiva.has(groupKey)) {
        byYeshiva.set(groupKey, {
          yeshivaId: req.yeshivaId,
          yeshivaName: req.yeshivaName,
          slots: [],
        });
      }

      byYeshiva.get(groupKey)!.slots.push({
        id: req.id,
        raw: req,
        studentsCount: req.studentsCount,
        allDays,
        futureDays,
        daysLabel: futureDays
          .map((iso) => dayNameMap.get(iso) || iso)
          .join(", "),
        assigned: 0,
        assignments: [],
      });
    }

    const groups: YeshivaGroup[] = Array.from(byYeshiva.values()).map((g) => {
      // הבקשות של הישיבה לפי היום הראשון שלהן
      g.slots.sort((a, b) => a.futureDays[0].localeCompare(b.futureDays[0]));

      // מחלקים כל שיבוץ לבקשה אחת בלבד, כדי שבקשות שחופפות בימים
      // לא יספרו את אותו שיבוץ פעמיים: קודם לבקשה הראשונה שעדיין חסרים בה תלמידים.
      const remaining = new Map<string, number>(
        g.slots.map((s) => [s.id, s.studentsCount]),
      );

      const yeshivaAssignments = g.yeshivaId
        ? assignments
            .filter((a) => a.yeshivaId === g.yeshivaId)
            .sort(
              (a, b) =>
                a.dateISO.localeCompare(b.dateISO) ||
                a.timeSlot.localeCompare(b.timeSlot),
            )
        : [];

      for (const a of yeshivaAssignments) {
        const covering = g.slots.filter((s) => s.allDays.includes(a.dateISO));
        if (covering.length === 0) continue;

        const target =
          covering.find((s) => (remaining.get(s.id) || 0) > 0) || covering[0];

        target.assignments.push(a);
        target.assigned += a.studentsCount;
        remaining.set(target.id, (remaining.get(target.id) || 0) - a.studentsCount);
      }

      const activeDays = new Set<string>();
      g.slots.forEach((s) => s.futureDays.forEach((d) => activeDays.add(d)));

      // כל השיבוצים של הישיבה (מכל הבקשות), לפי תאריך ושעה - להעתקה כטקסט
      const allAssignments = g.slots
        .flatMap((s) => s.assignments)
        .sort(
          (a, b) =>
            a.dateISO.localeCompare(b.dateISO) ||
            a.timeSlot.localeCompare(b.timeSlot),
        );

      return { ...g, activeDaysCount: activeDays.size, allAssignments };
    });

    // הישיבות עצמן לפי הבקשה הקרובה ביותר שלהן
    groups.sort((a, b) =>
      a.slots[0].futureDays[0].localeCompare(b.slots[0].futureDays[0]),
    );
    return groups;
  }, [examRequests, assignments, todayISO, dayNameMap]);

  const toggleDay = (iso: string) => {
    setSelectedDaysISO((prev) =>
      prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso],
    );
  };

  const resetForm = () => {
    setEditingRequest(null);
    setSelectedDaysISO([]);
    setStudentsCount("10");
    setSelectedYeshivaId("");
    setWeekOffset(0);
  };

  const startEdit = (req: ExamRequest) => {
    const days = [...(req.selectedDaysISO || [])].sort();
    setEditingRequest(req);
    setStudentsCount(String(req.studentsCount));
    setSelectedDaysISO(days);
    setWeekOffset(days.length > 0 ? weekOffsetForISO(days[0]) : 0);

    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        y: Math.max(0, formYRef.current - 8),
        animated: true,
      });
    });
  };

  const handleSaveRequest = async () => {
    const yeshivaId = editingRequest
      ? editingRequest.yeshivaId
      : selectedYeshivaId;
    const count = parseInt(studentsCount, 10) || 0;

    if (!yeshivaId) {
      Alert.alert("חסרה ישיבה", "יש לבחור ישיבה מהרשימה.");
      return;
    }
    if (count <= 0) {
      Alert.alert("כמות לא תקינה", "יש להזין כמות תלמידים גדולה מ-0.");
      return;
    }
    if (selectedDaysISO.length === 0) {
      Alert.alert("לא נבחרו ימים", "יש לבחור לפחות יום אחד לבחינות.");
      return;
    }

    const sortedDays = [...selectedDaysISO].sort();
    const summary = buildDaysSummary(sortedDays);

    try {
      setSaving(true);

      // קודם יוצרים את הבקשה המעודכנת ורק אחר כך מוחקים את הישנה,
      // כדי שלא יאבד מידע אם אחת הפעולות נכשלת.
      await addExamRequest({
        yeshivaId,
        studentsCount: count,
        selectedDaysISO: sortedDays,
        hebrewDaysSummary: summary,
      });

      if (editingRequest) {
        await deleteExamRequest(editingRequest.id);
        resetForm();
        Alert.alert("עודכן", "הבקשה עודכנה בהצלחה.");
      } else {
        setSelectedDaysISO([]);
        Alert.alert("נשמר", "בקשת המבחנים נשמרה ועודכנה בהערות הצוות.");
      }
    } catch (err) {
      console.warn("saveExamRequest error:", err);
      Alert.alert("שגיאה", "לא ניתן לשמור את הבקשה כרגע.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRequest = (req: ExamRequest) => {
    Alert.alert(
      "מחיקת בקשה",
      `למחוק את בקשת המבחנים עבור "${req.yeshivaName}" (${req.studentsCount} תלמידים)?`,
      [
        { text: "ביטול", style: "cancel" },
        {
          text: "מחק",
          style: "destructive",
          onPress: async () => {
            try {
              setDeletingRequestId(req.id);
              await deleteExamRequest(req.id);
              if (editingRequest?.id === req.id) resetForm();
            } catch (err) {
              console.warn("deleteExamRequest error:", err);
              Alert.alert("שגיאה", "לא ניתן למחוק את הבקשה כרגע.");
            } finally {
              setDeletingRequestId(null);
            }
          },
        },
      ],
    );
  };

  // ---- העתקת שיבוצי ישיבה כטקסט ----
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  /** טקסט מוכן לשליחה: שיבוצים עתידיים של הישיבה, מקובצים לפי תאריך */
  const buildAssignmentsText = (group: YeshivaGroup): string => {
    const upcoming = group.allAssignments.filter(
      (a) => a.dateISO >= todayISO,
    );
    if (upcoming.length === 0) return "";

    const lines: string[] = [`שיבוצי מבחנים - ${group.yeshivaName}`];
    let currentDate = "";

    for (const a of upcoming) {
      if (a.dateISO !== currentDate) {
        currentDate = a.dateISO;
        lines.push("");
        lines.push(a.hebrewDateStr || a.dateISO);
      }
      lines.push(
        `• ${a.timeSlot} - הרב ${a.rabbiName} (${a.studentsCount} תלמידים)`,
      );
    }

    return lines.join("\n");
  };

  const handleCopyAssignments = async (group: YeshivaGroup) => {
    const text = buildAssignmentsText(group);
    if (!text) {
      Alert.alert(
        "אין שיבוצים",
        "אין עדיין שיבוצים עתידיים להעתקה עבור ישיבה זו.",
      );
      return;
    }

    try {
      await Clipboard.setStringAsync(text);
      const key = group.yeshivaId || group.yeshivaName;
      setCopiedKey(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedKey(null), 2000);
    } catch (err) {
      console.warn("copy assignments error:", err);
      Alert.alert("שגיאה", "לא ניתן להעתיק כרגע.");
    }
  };

  const isEditing = !!editingRequest;

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* סרגל ניהול מהיר לישיבות ורבנים */}
      <View style={styles.card}>
        <Text style={styles.title}>ניהול מערכת</Text>
        <View style={styles.managementRow}>
          <TouchableOpacity
            style={styles.manageYeshivotBtn}
            onPress={() => setYeshivotModalVisible(true)}
          >
            <Text style={styles.manageYeshivotText}>
              ניהול ישיבות ({yeshivot.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.manageRabbisBtn}
            onPress={() => setRabbisModalVisible(true)}
          >
            <Text style={styles.manageRabbisText}>
              ניהול רבנים ({rabbis.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* הוספה / עריכת בקשת מבחנים */}
      <View
        style={[styles.card, isEditing && styles.cardEditing]}
        onLayout={(e) => {
          formYRef.current = e.nativeEvent.layout.y;
        }}
      >
        <Text style={styles.title}>
          {isEditing ? "עריכת בקשה" : "הוספת בקשת מבחנים"}
        </Text>

        {isEditing ? (
          <Text style={styles.editingYeshiva}>
            ישיבה: {editingRequest?.yeshivaName}
          </Text>
        ) : yeshivot.length === 0 ? (
          <Text style={styles.mutedText}>
            אין ישיבות במערכת. לחץ על ״ניהול ישיבות״ להוספה.
          </Text>
        ) : (
          <YeshivaSelector
            yeshivot={yeshivot}
            selectedYeshivaId={selectedYeshivaId}
            onSelectYeshiva={(y) => setSelectedYeshivaId(y.id)}
          />
        )}

        <Text style={styles.label}>כמות תלמידים למבחן:</Text>
        <TextInput
          style={styles.input}
          value={studentsCount}
          onChangeText={setStudentsCount}
          keyboardType="numeric"
          textAlign="right"
        />

        <View style={styles.weekNav}>
          <TouchableOpacity
            style={styles.smallBtn}
            onPress={() => setWeekOffset((w) => w - 1)}
          >
            <Text style={styles.smallBtnText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.weekRange}>
            {getWeekRangeTitle(currentSunday)}
          </Text>
          <TouchableOpacity
            style={styles.smallBtn}
            onPress={() => setWeekOffset((w) => w + 1)}
          >
            <Text style={styles.smallBtnText}>›</Text>
          </TouchableOpacity>
        </View>

        {[week1Days, week2Days].map((wk, idx) => (
          <View key={idx} style={styles.daysRow}>
            {wk.map((day) => {
              const isPicked = selectedDaysISO.includes(day.iso);
              return (
                <TouchableOpacity
                  key={day.iso}
                  onPress={() => toggleDay(day.iso)}
                  style={[styles.dayPickCell, isPicked && styles.dayPickActive]}
                >
                  <Text style={styles.dayPickLabel}>{day.dayLabel}</Text>
                  <Text
                    style={[
                      styles.dayPickNum,
                      isPicked && styles.dayPickTextActive,
                    ]}
                  >
                    {day.hebrewDayNum}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}

        <Text style={styles.selectedCountText}>
          נבחרו {selectedDaysISO.length} ימים
        </Text>

        <TouchableOpacity
          style={[styles.primaryBtn, saving && styles.btnDisabled]}
          disabled={saving}
          onPress={handleSaveRequest}
        >
          <Text style={styles.primaryBtnText}>
            {saving ? "שומר..." : isEditing ? "שמור שינויים" : "שמור בקשה"}
          </Text>
        </TouchableOpacity>

        {isEditing ? (
          <TouchableOpacity
            style={styles.cancelEditBtn}
            disabled={saving}
            onPress={resetForm}
          >
            <Text style={styles.cancelEditText}>ביטול עריכה</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* בקשות קיימות מאוחדות לפי ישיבה (RTL) */}
      <View style={styles.card}>
        <Text style={styles.title}>
          בקשות קיימות ({groupedUpcomingRequests.length})
        </Text>
        {groupedUpcomingRequests.length === 0 ? (
          <Text style={styles.mutedText}>אין בקשות עם ימים עתידיים.</Text>
        ) : (
          groupedUpcomingRequests.map((group) => (
            <View
              key={group.yeshivaId || group.yeshivaName}
              style={styles.reqItem}
            >
              <View style={styles.reqTopRow}>
                <Text style={styles.reqYeshiva}>{group.yeshivaName}</Text>
                <Text style={styles.reqMeta}>
                  {group.activeDaysCount} ימים פעילים
                </Text>

                <TouchableOpacity
                  style={[
                    styles.copyBtn,
                    copiedKey === (group.yeshivaId || group.yeshivaName) &&
                      styles.copyBtnDone,
                  ]}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  onPress={() => handleCopyAssignments(group)}
                >
                  <Text
                    style={[
                      styles.copyBtnText,
                      copiedKey === (group.yeshivaId || group.yeshivaName) &&
                        styles.copyBtnTextDone,
                    ]}
                  >
                    {copiedKey === (group.yeshivaId || group.yeshivaName)
                      ? "הועתק ✓"
                      : "העתק"}
                  </Text>
                </TouchableOpacity>
              </View>

              {group.slots.map((slot) => {
                const isBeingEdited = editingRequest?.id === slot.id;
                const isComplete = slot.assigned >= slot.studentsCount;

                return (
                  <View
                    key={slot.id}
                    style={[
                      styles.requestBlock,
                      isBeingEdited && styles.requestBlockEditing,
                    ]}
                  >
                    <View style={styles.requestHeader}>
                      <View style={styles.requestInfo}>
                        <Text style={styles.requestTitle}>
                          {slot.studentsCount} תלמידים
                        </Text>
                        <Text style={styles.requestDays}>
                          ימים: {slot.daysLabel}
                        </Text>
                      </View>

                      <View style={styles.slotActions}>
                        <TouchableOpacity
                          style={styles.editReqBtn}
                          disabled={saving}
                          onPress={() => startEdit(slot.raw)}
                        >
                          <Text style={styles.editReqText}>
                            {isBeingEdited ? "בעריכה" : "ערוך"}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.deleteReqBtn}
                          disabled={deletingRequestId === slot.id}
                          onPress={() => handleDeleteRequest(slot.raw)}
                        >
                          <Text style={styles.deleteReqText}>
                            {deletingRequestId === slot.id ? "..." : "מחק"}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.assignedBox}>
                      <Text
                        style={[
                          styles.assignedStats,
                          isComplete && styles.assignedStatsDone,
                        ]}
                      >
                        שובצו {slot.assigned} מתוך {slot.studentsCount}
                      </Text>

                      {slot.assignments.length === 0 ? (
                        <Text style={styles.noRabbiText}>
                          טרם שובצו רבנים
                        </Text>
                      ) : (
                        slot.assignments.map((a) => (
                          <Text key={a.id} style={styles.rabbiLine}>
                            {dayNameMap.get(a.dateISO) || ""} {a.timeSlot} •
                            הרב {a.rabbiName} • {a.studentsCount} תלמידים
                          </Text>
                        ))
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          ))
        )}
      </View>

      <YeshivotManagementModal
        visible={yeshivotModalVisible}
        onClose={() => setYeshivotModalVisible(false)}
      />

      <RabbisManagementModal
        visible={rabbisModalVisible}
        onClose={() => setRabbisModalVisible(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 12, gap: 12, paddingBottom: 28 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  cardEditing: {
    borderColor: Colors.gold,
    borderWidth: 2,
  },
  managementRow: {
    flexDirection: "row",
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: Colors.navy,
    textAlign: "right",
    writingDirection: "rtl",
  },
  manageYeshivotBtn: {
    flex: 1,
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: Colors.gold,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: "center",
  },
  manageYeshivotText: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.brown,
  },
  manageRabbisBtn: {
    flex: 1,
    backgroundColor: Colors.navyLight || "#e2e8f0",
    borderWidth: 1,
    borderColor: Colors.navy,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: "center",
  },
  manageRabbisText: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.navy,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.navy,
    textAlign: "right",
    writingDirection: "rtl",
  },
  mutedText: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: "right",
    writingDirection: "rtl",
  },
  editingYeshiva: {
    fontSize: 14,
    fontWeight: "800",
    color: Colors.brown,
    textAlign: "right",
    writingDirection: "rtl",
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    backgroundColor: Colors.background,
    color: Colors.textDark,
  },
  weekNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  smallBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.background,
  },
  smallBtnText: { fontSize: 16, fontWeight: "700", color: Colors.navy },
  weekRange: { fontSize: 13, fontWeight: "700", color: Colors.navy },
  daysRow: { flexDirection: "row", gap: 6 },
  dayPickCell: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 8,
    alignItems: "center",
    backgroundColor: Colors.background,
    gap: 2,
  },
  dayPickActive: { backgroundColor: Colors.navy, borderColor: Colors.navy },
  dayPickLabel: { fontSize: 10, color: Colors.textMuted, fontWeight: "700" },
  dayPickNum: { fontSize: 13, fontWeight: "800", color: Colors.navy },
  dayPickTextActive: { color: "#fff" },
  selectedCountText: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.brown,
    textAlign: "right",
    writingDirection: "rtl",
  },
  primaryBtn: {
    backgroundColor: Colors.navy,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 4,
  },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  cancelEditBtn: {
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  cancelEditText: { color: Colors.navy, fontWeight: "800", fontSize: 13 },

  // ---- בקשות קיימות (RTL) ----
  reqItem: {
    direction: "rtl",
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  reqTopRow: {
    direction: "rtl",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  reqYeshiva: {
    fontSize: 14,
    fontWeight: "800",
    color: Colors.navy,
    flex: 1,
    textAlign: "right",
    writingDirection: "rtl",
  },
  reqMeta: {
    fontSize: 12,
    color: Colors.brown,
    writingDirection: "rtl",
  },
  requestBlock: {
    direction: "rtl",
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 8,
    gap: 6,
  },
  requestBlockEditing: {
    backgroundColor: Colors.goldLight,
    borderColor: Colors.gold,
  },
  requestHeader: {
    direction: "rtl",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  requestInfo: {
    flex: 1,
    gap: 2,
    alignItems: "flex-start", // ב-RTL: צד ימין
  },
  requestTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.navy,
    textAlign: "right",
    writingDirection: "rtl",
  },
  requestDays: {
    fontSize: 12,
    color: Colors.brown,
    textAlign: "right",
    writingDirection: "rtl",
  },
  slotActions: {
    direction: "rtl",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  editReqBtn: {
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: Colors.gold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  editReqText: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.brown,
  },
  deleteReqBtn: {
    backgroundColor: Colors.dangerLight,
    borderWidth: 1,
    borderColor: "#f5c2c2",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  deleteReqText: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.danger,
  },
  assignedBox: {
    direction: "rtl",
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 6,
    gap: 2,
    alignItems: "flex-start", // ב-RTL: צד ימין
  },
  assignedStats: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.brown,
    textAlign: "right",
    writingDirection: "rtl",
  },
  assignedStatsDone: {
    color: Colors.success,
  },
  noRabbiText: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: "right",
    writingDirection: "rtl",
  },
  rabbiLine: {
    fontSize: 12,
    color: Colors.navy,
    fontWeight: "600",
    textAlign: "right",
    writingDirection: "rtl",
  },
  copyBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.navy,
    backgroundColor: Colors.card,
  },
  copyBtnDone: {
    backgroundColor: Colors.navy,
  },
  copyBtnText: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.navy,
    writingDirection: "rtl",
  },
  copyBtnTextDone: {
    color: "#ffffff",
  },
});