import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from "react-native";
import { Stack } from "expo-router";
import { Colors } from "../../src/theme/colors";
import { useApp } from "../../src/context/AppContext";
import {
  getSundayOfWeek,
  getWeekRangeTitle,
  toISODate,
} from "../../src/utils/hebrewDate";
import { YeshivaSelector } from "../../src/components/YeshivaSelector";

export default function DelegationScreen() {
  const { yeshivot, examRequests, coordinators, delegateResponsibility } =
    useApp();

  const [targetCoordId, setTargetCoordId] = useState(
    coordinators[0]?.id || "",
  );
  const [delegationMode, setDelegationMode] = useState<"yeshiva" | "week">(
    "yeshiva",
  );
  const [selectedDelegationYeshivaId, setSelectedDelegationYeshivaId] =
    useState("");
  const [selectedWeekISO, setSelectedWeekISO] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const todayISO = useMemo(() => toISODate(new Date()), []);

  const weekOptions = useMemo(() => {
    const w0 = getSundayOfWeek(new Date(), 0);
    const w1 = getSundayOfWeek(new Date(), 1);
    const w2 = getSundayOfWeek(new Date(), 2);
    return [w0, w1, w2].map((sun) => ({
      weekStartISO: toISODate(sun),
      weekLabel: getWeekRangeTitle(sun),
    }));
  }, []);

  const yeshivaIdsWithFutureRequests = useMemo(() => {
    return new Set(
      examRequests
        .filter(
          (req) =>
            Array.isArray(req.selectedDaysISO) &&
            req.selectedDaysISO.some((dayISO) => dayISO >= todayISO),
        )
        .map((req) => req.yeshivaId),
    );
  }, [examRequests, todayISO]);

  const delegationHasFilter = useMemo(
    () => yeshivot.some((y) => yeshivaIdsWithFutureRequests.has(y.id)),
    [yeshivot, yeshivaIdsWithFutureRequests],
  );

  const yeshivotForDelegation = useMemo(() => {
    if (!delegationHasFilter) return yeshivot;
    return yeshivot.filter((y) => yeshivaIdsWithFutureRequests.has(y.id));
  }, [yeshivot, yeshivaIdsWithFutureRequests, delegationHasFilter]);

  const handleDelegate = async () => {
    const coordId = targetCoordId || coordinators[0]?.id;
    if (!coordId) {
      Alert.alert("חסר משתמש", "יש לבחור משתמש רשום להאצלה.");
      return;
    }

    try {
      setSubmitting(true);

      if (delegationMode === "yeshiva") {
        const yId = selectedDelegationYeshivaId;
        if (!yId) {
          Alert.alert("חסרה ישיבה", "יש לבחור ישיבה מהרשימה.");
          return;
        }
        await delegateResponsibility({
          type: "yeshiva",
          targetCoordinatorId: coordId,
          yeshivaId: yId,
        });
        Alert.alert("האצלה בוצעה", "האחריות על הישיבה והשיבוצים שלה הועברה.");
      } else {
        const chosenWeek =
          weekOptions.find((w) => w.weekStartISO === selectedWeekISO) ||
          weekOptions[0];
        if (!chosenWeek) return;
        await delegateResponsibility({
          type: "week",
          targetCoordinatorId: coordId,
          weekStartISO: chosenWeek.weekStartISO,
          weekLabel: chosenWeek.weekLabel,
        });
        Alert.alert(
          "האצלה שבועית בוצעה",
          `האחריות לשבוע (${chosenWeek.weekLabel}) הועברה.`,
        );
      }
    } catch (err) {
      console.warn("delegateResponsibility error:", err);
      Alert.alert("שגיאה", "לא ניתן לבצע את ההאצלה כרגע.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>האצלת אחריות</Text>

          <Text style={styles.label}>בחר משתמש להאצלה:</Text>
          {coordinators.length === 0 ? (
            <Text style={styles.mutedText}>אין משתמשים רשומים להאצלה.</Text>
          ) : (
            <View style={styles.coordChipsWrap}>
              {coordinators.map((coord) => {
                const active =
                  (targetCoordId || coordinators[0]?.id) === coord.id;
                return (
                  <TouchableOpacity
                    key={coord.id}
                    onPress={() => setTargetCoordId(coord.id)}
                    style={[
                      styles.selectChip,
                      active && styles.selectChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.selectChipText,
                        active && styles.selectChipTextActive,
                      ]}
                    >
                      {coord.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={styles.modeRow}>
            <TouchableOpacity
              onPress={() => {
                setDelegationMode("yeshiva");
                setSelectedDelegationYeshivaId("");
              }}
              style={[
                styles.modeBtn,
                delegationMode === "yeshiva" && styles.modeBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  delegationMode === "yeshiva" && styles.modeBtnTextActive,
                ]}
              >
                לפי ישיבה
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setDelegationMode("week")}
              style={[
                styles.modeBtn,
                delegationMode === "week" && styles.modeBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  delegationMode === "week" && styles.modeBtnTextActive,
                ]}
              >
                לפי שבוע
              </Text>
            </TouchableOpacity>
          </View>

          {delegationMode === "yeshiva" ? (
            <>
              {yeshivotForDelegation.length === 0 ? (
                <Text style={styles.mutedText}>אין ישיבות זמינות להאצלה.</Text>
              ) : (
                <YeshivaSelector
                  yeshivot={yeshivotForDelegation}
                  selectedYeshivaId={selectedDelegationYeshivaId}
                  onSelectYeshiva={(y) => setSelectedDelegationYeshivaId(y.id)}
                />
              )}
              {delegationHasFilter ? (
                <Text style={styles.mutedText}>
                  מוצגות רק ישיבות עם בקשות עתידיות.
                </Text>
              ) : null}
            </>
          ) : (
            <>
              <Text style={styles.label}>בחר שבוע:</Text>
              <View style={styles.columnList}>
                {weekOptions.map((wk) => {
                  const active =
                    (selectedWeekISO || weekOptions[0]?.weekStartISO) ===
                    wk.weekStartISO;
                  return (
                    <TouchableOpacity
                      key={wk.weekStartISO}
                      onPress={() => setSelectedWeekISO(wk.weekStartISO)}
                      style={[
                        styles.columnOptionCard,
                        active && styles.columnOptionCardActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.columnOptionTitle,
                          active && styles.columnOptionTitleActive,
                        ]}
                      >
                        {wk.weekLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <TouchableOpacity
            style={[styles.delegateBtn, submitting && styles.btnDisabled]}
            disabled={submitting}
            onPress={handleDelegate}
          >
            <Text style={styles.delegateBtnText}>
              {submitting ? "מבצע..." : "בצע האצלת אחריות"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 12, gap: 12, paddingBottom: 28 },
  card: {
    direction: "rtl",
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: Colors.navy,
    textAlign: "right",
    writingDirection: "rtl",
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

  // משתמשים להאצלה (RTL, עוטף שורות במקום גלילה אופקית)
  coordChipsWrap: {
    direction: "rtl",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  selectChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  selectChipActive: { backgroundColor: Colors.navy, borderColor: Colors.navy },
  selectChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.navy,
    writingDirection: "rtl",
  },
  selectChipTextActive: { color: "#fff" },

  modeRow: { direction: "rtl", flexDirection: "row", gap: 8 },
  modeBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    backgroundColor: Colors.background,
  },
  modeBtnActive: { backgroundColor: Colors.navy, borderColor: Colors.navy },
  modeBtnText: { fontSize: 13, fontWeight: "700", color: Colors.navy },
  modeBtnTextActive: { color: "#fff" },

  columnList: {
    direction: "rtl",
    flexDirection: "column",
    gap: 8,
  },
  columnOptionCard: {
    direction: "rtl",
    width: "100%",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    alignItems: "flex-start", // ב-RTL: צד ימין
  },
  columnOptionCardActive: {
    backgroundColor: Colors.navy,
    borderColor: Colors.navy,
  },
  columnOptionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.navy,
    textAlign: "right",
    writingDirection: "rtl",
  },
  columnOptionTitleActive: { color: "#ffffff" },

  delegateBtn: {
    backgroundColor: Colors.gold,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 4,
  },
  btnDisabled: { opacity: 0.6 },
  delegateBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
});