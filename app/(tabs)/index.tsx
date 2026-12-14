import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  StyleSheet,
  Alert,
} from "react-native";
import { Colors } from "../../src/theme/colors";
import { useApp } from "../../src/context/AppContext";
import {
  getSundayOfWeek,
  getWorkWeekDays,
  getWeekRangeTitle,
  toISODate,
} from "../../src/utils/hebrewDate";
import { RabbiSelector } from "../../src/components/RabbiSelector";
import { YeshivaSelector } from "../../src/components/YeshivaSelector";
import { Assignment } from "../../src/types";
import * as Clipboard from "expo-clipboard";

type DraftAssignment = Omit<Assignment, "id" | "coordinatorId" | "createdAt">;

function addThirtyMinutes(slot: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(slot.trim());
  if (!match) return "16:30";
  const hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return "16:30";
  }
  const totalMinutes = (hours * 60 + minutes + 30) % (24 * 60);
  const nextH = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const nextM = String(totalMinutes % 60).padStart(2, "0");
  return `${nextH}:${nextM}`;
}

/** הופך שיבוץ קיים לטיוטה (בלי שדות שהמערכת מוסיפה לבד) */
function assignmentToDraft(a: Assignment): DraftAssignment {
  const {
    id: _id,
    coordinatorId: _coordinatorId,
    createdAt: _createdAt,
    ...rest
  } = a;
  return rest as DraftAssignment;
}

export default function CalendarScreen() {
  const {
    rabbis,
    yeshivot,
    examRequests,
    assignments,
    addAssignment,
    deleteAssignment,
  } = useApp();

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedISO, setSelectedISO] = useState<string>(() =>
    toISODate(new Date()),
  );
  const [modalVisible, setModalVisible] = useState(false);

  const [selectedRabbiId, setSelectedRabbiId] = useState("");
  const [selectedRabbiName, setSelectedRabbiName] = useState("");
  const [selectedYeshivaId, setSelectedYeshivaId] = useState("");
  const [timeSlot, setTimeSlot] = useState("16:00");
  const [studentsCount, setStudentsCount] = useState("1");
  const [drafts, setDrafts] = useState<DraftAssignment[]>([]);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // עריכת שיבוץ קיים
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(
    null,
  );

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
  const allShownDays = useMemo(
    () => [...week1Days, ...week2Days],
    [week1Days, week2Days],
  );

  const selectedDayObj =
    allShownDays.find((d) => d.iso === selectedISO) || week1Days[0];

  // רק ישיבות שיש להן בקשת מבחנים ביום שנבחר בלוח השנה
  const eligibleYeshivot = useMemo(() => {
    const yeshivaIdsForSelectedDay = new Set(
      examRequests
        .filter(
          (req) =>
            Array.isArray(req.selectedDaysISO) &&
            req.selectedDaysISO.includes(selectedDayObj.iso),
        )
        .map((req) => req.yeshivaId),
    );

    return yeshivot.filter((y) => yeshivaIdsForSelectedDay.has(y.id));
  }, [yeshivot, examRequests, selectedDayObj.iso]);

  // ברשימת הבחירה: הישיבות של היום, ובעריכה גם הישיבה הנוכחית של השיבוץ
  const yeshivotForModal = useMemo(() => {
    if (!editingAssignment) return eligibleYeshivot;
    if (eligibleYeshivot.some((y) => y.id === editingAssignment.yeshivaId)) {
      return eligibleYeshivot;
    }
    const current = yeshivot.find((y) => y.id === editingAssignment.yeshivaId);
    return current ? [...eligibleYeshivot, current] : eligibleYeshivot;
  }, [eligibleYeshivot, editingAssignment, yeshivot]);

  const dayAssignments = useMemo(
    () =>
      assignments
        .filter((a) => a.dateISO === selectedDayObj.iso)
        .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot)),
    [assignments, selectedDayObj.iso],
  );

  const openModal = () => {
    setConflictError(null);
    setDrafts([]);
    setEditingAssignment(null);
    // בלי ברירת מחדל: הבחירה נעשית דרך שדות החיפוש
    setSelectedRabbiId("");
    setSelectedRabbiName("");
    setSelectedYeshivaId("");
    setTimeSlot("16:00");
    setStudentsCount("1");
    setModalVisible(true);
  };

  const openEditModal = (item: Assignment) => {
    setConflictError(null);
    setDrafts([]);
    setEditingAssignment(item);
    setSelectedRabbiId(item.rabbiId);
    setSelectedRabbiName(item.rabbiName);
    setSelectedYeshivaId(item.yeshivaId);
    setTimeSlot(item.timeSlot);
    setStudentsCount(String(item.studentsCount));
    setModalVisible(true);
  };

  const closeModal = () => {
    setDrafts([]);
    setEditingAssignment(null);
    setConflictError(null);
    setModalVisible(false);
  };

  const buildCurrentDraft = ():
    | { ok: true; draft: DraftAssignment }
    | { ok: false; error: string } => {
    const rabbi = rabbis.find((r) => r.id === selectedRabbiId);
    const yeshiva = yeshivotForModal.find((y) => y.id === selectedYeshivaId);
    const count = parseInt(studentsCount, 10) || 1;
    const currentSlot = timeSlot.trim() || "16:00";

    if (!rabbi || !yeshiva) {
      return {
        ok: false,
        error: "יש לבחור רב וישיבה מהרשימות.",
      };
    }

    // בעריכה, השיבוץ שאנחנו עורכים לא נחשב התנגשות עם עצמו
    const existsInDb = assignments.some(
      (a) =>
        a.id !== editingAssignment?.id &&
        a.rabbiId === rabbi.id &&
        a.dateISO === selectedDayObj.iso &&
        a.timeSlot.trim() === currentSlot,
    );
    if (existsInDb) {
      return {
        ok: false,
        error: `התנגשות! הרב ${rabbi.name} כבר משובץ בשעה ${currentSlot} ביום זה.`,
      };
    }

    const existsInDrafts = drafts.some(
      (d) =>
        d.rabbiId === rabbi.id &&
        d.dateISO === selectedDayObj.iso &&
        d.timeSlot.trim() === currentSlot,
    );
    if (existsInDrafts) {
      return {
        ok: false,
        error: `השעה ${currentSlot} עבור הרב ${rabbi.name} כבר נוספה לרשימת השיבוצים הממתינים לשמירה.`,
      };
    }

    return {
      ok: true,
      draft: {
        rabbiId: rabbi.id,
        rabbiName: rabbi.name,
        yeshivaId: yeshiva.id,
        yeshivaName: yeshiva.name,
        dateISO: selectedDayObj.iso,
        hebrewDateStr: selectedDayObj.fullHebrew,
        timeSlot: currentSlot,
        studentsCount: count,
      },
    };
  };

  const handleQueueNextSlot = () => {
    const built = buildCurrentDraft();
    if (!built.ok) {
      setConflictError(built.error);
      return;
    }

    setConflictError(null);
    setDrafts((prev) => [...prev, built.draft]);
    // מציע את אותו הרב ואותה הישיבה חצי שעה אחרי, עם אפשרות לשנות הכל
    setTimeSlot(addThirtyMinutes(built.draft.timeSlot));
    setStudentsCount("1");
  };

  const handleSaveAllDrafts = async () => {
    const itemsToSave: DraftAssignment[] = [...drafts];

    // אם אחד מהשדות נבחר, נכלול גם את השיבוץ הנוכחי בשמירה (ונציג שגיאה אם חסר משהו)
    const hasCurrentSelection = Boolean(selectedRabbiId || selectedYeshivaId);
    if (hasCurrentSelection || itemsToSave.length === 0) {
      const built = buildCurrentDraft();
      if (!built.ok) {
        setConflictError(built.error);
        return;
      }
      itemsToSave.push(built.draft);
    }

    try {
      setSaving(true);
      setConflictError(null);

      for (const item of itemsToSave) {
        const res = await addAssignment(item);
        if (!res.ok) {
          setConflictError(res.error || "אירעה התנגשות בעת שמירת השיבוצים.");
          return;
        }
      }

      closeModal();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    const old = editingAssignment;
    if (!old) return;

    const built = buildCurrentDraft();
    if (!built.ok) {
      setConflictError(built.error);
      return;
    }

    let deleted = false;
    let added = false;

    try {
      setSaving(true);
      setConflictError(null);

      // מוחקים את הישן ואז מוסיפים את המעודכן, כדי שלא תהיה התנגשות עם עצמו.
      // אם ההוספה נכשלת, מחזירים את השיבוץ המקורי.
      await deleteAssignment(old.id);
      deleted = true;

      const res = await addAssignment(built.draft);
      if (!res.ok) {
        await addAssignment(assignmentToDraft(old));
        setConflictError(
          res.error || "לא ניתן לשמור את השינויים. השיבוץ המקורי נשמר.",
        );
        return;
      }

      added = true;
      closeModal();
    } catch (err) {
      console.warn("edit assignment error:", err);
      if (deleted && !added) {
        try {
          await addAssignment(assignmentToDraft(old));
        } catch (restoreErr) {
          console.warn("restore assignment error:", restoreErr);
        }
      }
      setConflictError("לא ניתן לשמור את השינויים כרגע.");
    } finally {
      setSaving(false);
    }
  };

  const renderWeekRow = (days: ReturnType<typeof getWorkWeekDays>) => (
    <View style={styles.weekRow}>
      {days.map((day) => {
        const isSelected = day.iso === selectedDayObj.iso;
        const count = assignments.filter((a) => a.dateISO === day.iso).length;

        return (
          <TouchableOpacity
            key={day.iso}
            onPress={() => setSelectedISO(day.iso)}
            activeOpacity={0.85}
            style={[styles.dayCell, isSelected && styles.dayCellSelected]}
          >
            <View style={styles.dayCellHeader}>
              <Text style={styles.hebrewDayText}>{day.hebrewDayNum}</Text>
              {count > 0 && (
                <View style={styles.countDot}>
                  <Text style={styles.countDotText}>{count}</Text>
                </View>
              )}
            </View>

            {day.holiday ? (
              <View style={styles.holidayBadge}>
                <Text numberOfLines={2} style={styles.holidayText}>
                  {day.holiday}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const isEditing = !!editingAssignment;

  const handleCopyDayAssignments = async () => {
    if (dayAssignments.length === 0) return;

    const studentLines: string[] = [];
    let index = 1;

    for (const item of dayAssignments) {
      const count = Math.max(1, Number(item.studentsCount) || 1);
      const cleanRabbi = item.rabbiName.trim().replace(/^הרב\s+/, "");

      for (let i = 0; i < count; i++) {
        studentLines.push(
          `${index++}. הרב ${cleanRabbi}, ${item.timeSlot} - ${item.yeshivaName}`,
        );
      }
    }

    const textToCopy = [
      `מבחנים ליום ${selectedDayObj.fullHebrew}`,
      ...studentLines,
    ].join("\n");

    await Clipboard.setStringAsync(textToCopy);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.navHeader}>
          <TouchableOpacity
            style={styles.arrowBtn}
            onPress={() => setWeekOffset((w) => w - 1)}
          >
            <Text style={styles.arrowText}>‹</Text>
          </TouchableOpacity>

          <View style={styles.titleCluster}>
            <Text style={styles.rangeTitle}>
              {getWeekRangeTitle(currentSunday)}
            </Text>
            <TouchableOpacity
              style={styles.todayBtn}
              onPress={() => {
                setWeekOffset(0);
                setSelectedISO(toISODate(new Date()));
              }}
            >
              <Text style={styles.todayBtnText}>היום</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.arrowBtn}
            onPress={() => setWeekOffset((w) => w + 1)}
          >
            <Text style={styles.arrowText}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.daysHeaderRow}>
          {week1Days.map((d) => (
            <Text key={d.dayLabel} style={styles.dayHeaderLabel}>
              {d.dayLabel}
            </Text>
          ))}
        </View>

        {renderWeekRow(week1Days)}
        {renderWeekRow(week2Days)}
      </View>

      <View style={styles.card}>
        <View style={styles.selectedDayTop}>
          <Text style={styles.selectedDateTitle}>
            {selectedDayObj.fullHebrew}
          </Text>
          <View style={styles.dayTopActions}>
            {dayAssignments.length > 0 ? (
              <TouchableOpacity
                style={styles.copyBtn}
                onPress={handleCopyDayAssignments}
              >
                <Text style={styles.copyBtnText}>העתק</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity style={styles.addBtn} onPress={openModal}>
              <Text style={styles.addBtnText}>+ הוספת מבחנים</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.divider} />

        {dayAssignments.length === 0 ? (
          <Text style={styles.emptyText}>אין מבחנים משובצים ליום זה.</Text>
        ) : (
          dayAssignments.map((item) => (
            <View key={item.id} style={styles.assignmentRow}>
              <View style={styles.assignmentInfo}>
                <Text style={styles.assignmentTitle}>
                  הרב {item.rabbiName} • {item.yeshivaName}
                </Text>
                <Text style={styles.assignmentMeta}>
                  שעה {item.timeSlot} • {item.studentsCount} תלמידים
                </Text>
              </View>

              <View style={styles.assignmentActions}>
                <TouchableOpacity
                  onPress={() => openEditModal(item)}
                  style={styles.editChip}
                >
                  <Text style={styles.editChipText}>ערוך</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    Alert.alert("ביטול שיבוץ", "להסיר שיבוץ זה מהלוח?", [
                      { text: "ביטול", style: "cancel" },
                      {
                        text: "הסר",
                        style: "destructive",
                        onPress: () => deleteAssignment(item.id),
                      },
                    ])
                  }
                  style={styles.removeChip}
                >
                  <Text style={styles.removeChipText}>הסר</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {isEditing ? "עריכת שיבוץ" : "שיבוץ בוחן"} —{" "}
                {selectedDayObj.fullHebrew}
              </Text>

              {conflictError && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{conflictError}</Text>
                </View>
              )}

              <RabbiSelector
                rabbis={rabbis}
                selectedRabbiId={selectedRabbiId}
                onSelectRabbi={(rabbi) => {
                  setSelectedRabbiId(rabbi.id);
                  setSelectedRabbiName(rabbi.name);
                }}
              />

              {yeshivotForModal.length === 0 ? (
                <Text style={styles.warnText}>
                  אין ישיבות עם בקשות מבחנים ליום הזה. יש להוסיף בקשה ליום זה
                  בלשונית ״בקשות״.
                </Text>
              ) : (
                <YeshivaSelector
                  yeshivot={yeshivotForModal}
                  selectedYeshivaId={selectedYeshivaId}
                  onSelectYeshiva={(y) => setSelectedYeshivaId(y.id)}
                />
              )}

              <View style={styles.twoCols}>
                <View style={styles.col}>
                  <Text style={styles.inputLabel}>שעה:</Text>
                  <TextInput
                    style={styles.input}
                    value={timeSlot}
                    onChangeText={setTimeSlot}
                    placeholder="16:00"
                    textAlign="right"
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.inputLabel}>כמות תלמידים:</Text>
                  <TextInput
                    style={styles.input}
                    value={studentsCount}
                    onChangeText={setStudentsCount}
                    keyboardType="numeric"
                    textAlign="right"
                  />
                </View>
              </View>

              {/* <TouchableOpacity
                style={[styles.chainBtn, saving && styles.disabledBtn]}
                disabled={saving}
                onPress={handleQueueNextSlot}
              >
                <Text style={styles.chainBtnText}>
                  + הוסף שיבוץ נוסף (אותו רב, ישיבה וחצי שעה אחרי)
                </Text>
              </TouchableOpacity> */}

              {drafts.length > 0 ? (
                <View style={styles.draftsBox}>
                  <Text style={styles.draftsTitle}>
                    שיבוצים מוכנים לשמירה ({drafts.length}):
                  </Text>
                  {drafts.map((d, idx) => (
                    <View
                      key={`${d.rabbiId}-${d.timeSlot}-${idx}`}
                      style={styles.draftRow}
                    >
                      <Text style={styles.draftText}>
                        {d.timeSlot} — הרב {d.rabbiName} • {d.yeshivaName} (
                        {d.studentsCount})
                      </Text>
                      <TouchableOpacity
                        onPress={() =>
                          setDrafts((prev) =>
                            prev.filter((_, itemIdx) => itemIdx !== idx),
                          )
                        }
                      >
                        <Text style={styles.draftRemove}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  disabled={saving}
                  onPress={closeModal}
                >
                  <Text style={styles.cancelBtnText}>ביטול</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmBtn, saving && styles.disabledBtn]}
                  disabled={saving}
                  onPress={isEditing ? handleSaveEdit : handleSaveAllDrafts}
                >
                  <Text style={styles.confirmBtnText}>
                    {saving
                      ? "שומר..."
                      : isEditing
                        ? "שמור שינויים"
                        : drafts.length > 0
                          ? `שמור הכול (${drafts.length + (selectedRabbiId || selectedYeshivaId ? 1 : 0)})`
                          : "שמור שיבוץ"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 12, gap: 12 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  navHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.background,
  },
  arrowText: { fontSize: 18, fontWeight: "700", color: Colors.navy },
  titleCluster: { alignItems: "center", gap: 4 },
  rangeTitle: { fontSize: 13, fontWeight: "800", color: Colors.navy },
  todayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  todayBtnText: { fontSize: 11, fontWeight: "700", color: Colors.navy },
  daysHeaderRow: { flexDirection: "row", marginBottom: 6 },
  dayHeaderLabel: {
    flex: 1,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: Colors.navy,
  },
  weekRow: { flexDirection: "row", gap: 5, marginBottom: 6 },
  dayCell: {
    flex: 1,
    minHeight: 68,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    padding: 5,
    justifyContent: "space-between",
  },
  dayCellSelected: {
    backgroundColor: Colors.navyLight,
    borderColor: Colors.navy,
    borderWidth: 1.5,
  },
  dayCellHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  hebrewDayText: { fontSize: 12, fontWeight: "800", color: Colors.navy },
  countDot: {
    backgroundColor: Colors.gold,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  countDotText: { fontSize: 10, fontWeight: "800", color: "#fff" },
  holidayBadge: {
    backgroundColor: Colors.goldLight,
    borderRadius: 4,
    paddingHorizontal: 3,
    paddingVertical: 2,
  },
  holidayText: { fontSize: 9, color: Colors.brown, fontWeight: "600" },
  selectedDayTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dayTopActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  copyBtn: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  copyBtnText: {
    color: Colors.navy,
    fontSize: 12,
    fontWeight: "700",
  },
  selectedDateTitle: { fontSize: 15, fontWeight: "800", color: Colors.navy },
  addBtn: {
    backgroundColor: Colors.navy,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: 10 },
  emptyText: {
    textAlign: "center",
    color: Colors.textMuted,
    fontSize: 13,
    paddingVertical: 12,
  },
  assignmentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 8,
    gap: 8,
  },
  assignmentInfo: { flex: 1, gap: 2 },
  assignmentTitle: { fontSize: 14, fontWeight: "700", color: Colors.navy },
  assignmentMeta: { fontSize: 12, color: Colors.brown },
  assignmentActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  editChip: {
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: Colors.gold,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  editChipText: { color: Colors.brown, fontSize: 12, fontWeight: "700" },
  removeChip: {
    backgroundColor: Colors.dangerLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  removeChipText: { color: Colors.danger, fontSize: 12, fontWeight: "700" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: "800", color: Colors.navy },
  errorBox: {
    backgroundColor: Colors.dangerLight,
    borderColor: Colors.danger,
    borderWidth: 1,
    padding: 10,
    borderRadius: 10,
  },
  errorText: { color: Colors.danger, fontSize: 12, fontWeight: "700" },
  inputLabel: { fontSize: 13, fontWeight: "700", color: Colors.navy },
  warnText: { color: Colors.danger, fontSize: 12 },
  twoCols: { flexDirection: "row", gap: 10 },
  col: { flex: 1, gap: 4 },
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
  chainBtn: {
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: Colors.gold,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 2,
  },
  chainBtnText: {
    color: Colors.brown,
    fontSize: 12,
    fontWeight: "800",
  },
  draftsBox: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  draftsTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.navy,
  },
  draftRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 2,
  },
  draftText: {
    fontSize: 12,
    color: Colors.brown,
    fontWeight: "600",
    flex: 1,
  },
  draftRemove: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.danger,
    paddingStart: 8,
  },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
  },
  cancelBtnText: { color: Colors.brown, fontWeight: "700" },
  confirmBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: Colors.navy,
    alignItems: "center",
  },
  confirmBtnText: { color: "#fff", fontWeight: "800" },
  disabledBtn: { opacity: 0.55 },
});
