import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Colors } from '../../src/theme/colors';
import { useApp } from '../../src/context/AppContext';
import { getSundayOfWeek, getWorkWeekDays, toISODate } from '../../src/utils/hebrewDate';

export default function StatsScreen() {
  const { assignments, rabbis } = useApp();
  const todayISO = toISODate(new Date());

  const currentWeekDays = useMemo(
    () => getWorkWeekDays(getSundayOfWeek(new Date(), 0)),
    []
  );

  const weekISOs = useMemo(
    () => new Set(currentWeekDays.map((d) => d.iso)),
    [currentWeekDays]
  );

  const weekAssignments = useMemo(
    () => assignments.filter((a) => weekISOs.has(a.dateISO)),
    [assignments, weekISOs]
  );

  const activeWeeklyRabbis = useMemo(() => {
    const map = new Map<string, { rabbiId: string; rabbiName: string }>();
    weekAssignments.forEach((a) => {
      if (!map.has(a.rabbiId)) {
        map.set(a.rabbiId, { rabbiId: a.rabbiId, rabbiName: a.rabbiName });
      }
    });
    return Array.from(map.values());
  }, [weekAssignments]);

  // סיכום כללי: שבועי מול כללי
  const totals = useMemo(() => {
    const weekStudents = weekAssignments.reduce((s, a) => s + a.studentsCount, 0);
    const allStudents = assignments.reduce((s, a) => s + a.studentsCount, 0);
    return {
      weekSlots: weekAssignments.length,
      weekStudents,
      allSlots: assignments.length,
      allStudents,
    };
  }, [assignments, weekAssignments]);

  // פירוט לכל רב: השבוע + כללי
  const rabbiStats = useMemo(() => {
    return rabbis
      .map((r) => {
        const weekMine = weekAssignments.filter((a) => a.rabbiId === r.id);
        const allMine = assignments.filter((a) => a.rabbiId === r.id);

        const weekSlots = weekMine.length;
        const weekStudents = weekMine.reduce((s, a) => s + a.studentsCount, 0);
        const allSlots = allMine.length;
        const allStudents = allMine.reduce((s, a) => s + a.studentsCount, 0);

        const weekPct =
          totals.weekStudents > 0
            ? Math.round((weekStudents / totals.weekStudents) * 100)
            : 0;
        const allPct =
          totals.allStudents > 0
            ? Math.round((allStudents / totals.allStudents) * 100)
            : 0;

        return {
          id: r.id,
          name: r.name,
          weekSlots,
          weekStudents,
          weekPct,
          allSlots,
          allStudents,
          allPct,
        };
      })
      .sort(
        (a, b) =>
          b.allStudents - a.allStudents || b.allSlots - a.allSlots
      );
  }, [assignments, weekAssignments, rabbis, totals]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* סיכום עליון */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>השבוע</Text>
          <Text style={styles.summaryBig}>{totals.weekSlots}</Text>
          <Text style={styles.summarySub}>
            שיבוצים · {totals.weekStudents} תלמידים
          </Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>בכללי</Text>
          <Text style={styles.summaryBig}>{totals.allSlots}</Text>
          <Text style={styles.summarySub}>
            שיבוצים · {totals.allStudents} תלמידים
          </Text>
        </View>
      </View>

      {/* טבלת השבוע */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>שיבוצי רבנים השבוע (א׳–ה׳)</Text>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: Colors.brown }]} />
              <Text style={styles.legendText}>עבר</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: Colors.gold }]} />
              <Text style={styles.legendText}>היום / עתיד</Text>
            </View>
          </View>
        </View>

        {activeWeeklyRabbis.length === 0 ? (
          <Text style={styles.emptyText}>אין רבנים משובצים לשבוע הנוכחי.</Text>
        ) : (
          activeWeeklyRabbis.map((rabbi) => {
            const rowTotal = weekAssignments.filter(
              (a) => a.rabbiId === rabbi.rabbiId
            ).length;

            return (
              <View key={rabbi.rabbiId} style={styles.rabbiBlock}>
                <View style={styles.rabbiBlockHeader}>
                  <Text style={styles.rabbiBlockName}>
                    הרב {rabbi.rabbiName}
                  </Text>
                  <Text style={styles.rabbiBlockTotal}>
                    {rowTotal} שיבוצים
                  </Text>
                </View>

                {currentWeekDays.map((d) => {
                  const isPast = d.iso < todayISO;
                  const cellAssignments = assignments.filter(
                    (a) => a.rabbiId === rabbi.rabbiId && a.dateISO === d.iso
                  );

                  return (
                    <View
                      key={d.iso}
                      style={[
                        styles.dayRow,
                        isPast ? styles.pastCell : styles.futureCell,
                      ]}
                    >
                      <View style={styles.dayLabelCol}>
                        <Text style={styles.dayLabelText}>
                          יום {d.dayLabel}
                        </Text>
                        <Text style={styles.daySubText}>{d.hebrewDayNum}</Text>
                      </View>

                      <View style={styles.dayPills}>
                        {cellAssignments.length === 0 ? (
                          <Text style={styles.dashText}>—</Text>
                        ) : (
                          cellAssignments.map((ca) => (
                            <View
                              key={ca.id}
                              style={[
                                styles.slotPill,
                                isPast
                                  ? styles.slotPillPast
                                  : styles.slotPillFuture,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.slotPillText,
                                  isPast && { color: Colors.brown },
                                ]}
                              >
                                {ca.yeshivaName} ({ca.studentsCount})
                              </Text>
                            </View>
                          ))
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })
        )}
      </View>

      {/* חלוקה לפי רב: השבוע מול כללי */}
      <View style={styles.card}>
        <Text style={styles.title}>שיבוצים לפי רב: השבוע מול כללי</Text>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: Colors.gold }]} />
            <Text style={styles.legendText}>השבוע</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: Colors.navy }]} />
            <Text style={styles.legendText}>בכללי</Text>
          </View>
        </View>

        {rabbiStats.map((item) => (
          <View key={item.id} style={styles.distRow}>
            <Text style={styles.distRabbi}>הרב {item.name}</Text>

            <View style={styles.distLine}>
              <View style={styles.distTop}>
                <Text style={styles.distLabelWeek}>השבוע</Text>
                <Text style={styles.distNumbers}>
                  {item.weekSlots} שיבוצים · {item.weekStudents} תלמידים (
                  {item.weekPct}%)
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    styles.barFillWeek,
                    { width: `${item.weekPct}%` },
                  ]}
                />
              </View>
            </View>

            <View style={styles.distLine}>
              <View style={styles.distTop}>
                <Text style={styles.distLabelAll}>בכללי</Text>
                <Text style={styles.distNumbers}>
                  {item.allSlots} שיבוצים · {item.allStudents} תלמידים (
                  {item.allPct}%)
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View
                  style={[styles.barFill, { width: `${item.allPct}%` }]}
                />
              </View>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 12, gap: 12 },

  summaryRow: { flexDirection: 'row', gap: 12 },
  summaryCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    gap: 2,
  },
  summaryLabel: { fontSize: 12, fontWeight: '700', color: Colors.brown },
  summaryBig: { fontSize: 30, fontWeight: '800', color: Colors.navy },
  summarySub: { fontSize: 11, color: Colors.textMuted, fontWeight: '600' },

  card: {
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
    flexWrap: 'wrap',
    gap: 6,
  },
  title: { fontSize: 16, fontWeight: '800', color: Colors.navy },
  legendRow: { flexDirection: 'row', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: Colors.brown, fontWeight: '600' },
  emptyText: {
    textAlign: 'center',
    color: Colors.textMuted,
    paddingVertical: 14,
  },

  rabbiBlock: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  rabbiBlockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.navy,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rabbiBlockName: { fontSize: 14, fontWeight: '800', color: '#fff' },
  rabbiBlockTotal: { fontSize: 12, fontWeight: '700', color: Colors.goldLight },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  dayLabelCol: { width: 56 },
  dayLabelText: { fontSize: 12, fontWeight: '800', color: Colors.navy },
  daySubText: { fontSize: 10, color: Colors.brown },
  dayPills: { flex: 1, gap: 4 },
  pastCell: { backgroundColor: '#f3ede6' },
  futureCell: { backgroundColor: '#fffdf9' },
  dashText: { color: Colors.textMuted, fontSize: 12 },
  slotPill: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    width: '100%',
  },
  slotPillPast: { backgroundColor: '#e6dcd1' },
  slotPillFuture: {
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: Colors.gold,
  },
  slotPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.navy,
    textAlign: 'center',
  },

  distRow: {
    gap: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  distLine: { gap: 3 },
  distTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  distRabbi: { fontSize: 14, fontWeight: '800', color: Colors.navy },
  distLabelWeek: { fontSize: 11, fontWeight: '700', color: Colors.gold },
  distLabelAll: { fontSize: 11, fontWeight: '700', color: Colors.navy },
  distNumbers: { fontSize: 12, fontWeight: '700', color: Colors.brown },
  barTrack: {
    height: 10,
    backgroundColor: Colors.cardMuted,
    borderRadius: 5,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: Colors.navy,
    borderRadius: 5,
  },
  barFillWeek: {
    backgroundColor: Colors.gold,
  },
});