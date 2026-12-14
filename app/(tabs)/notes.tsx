import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { Colors } from "../../src/theme/colors";
import { useApp } from "../../src/context/AppContext";
import { NoteCategory, TeamNote } from "../../src/types";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

const FILTERS: { key: NoteCategory; label: string; dotColor?: string }[] = [
  { key: "all", label: "הכול" },
  { key: "delegation", label: "האצלה", dotColor: "#9333ea" },
  { key: "rabbi_call", label: "שיחה עם ר״מ", dotColor: Colors.gold },
  { key: "yeshiva_update", label: "עדכון ישיבה", dotColor: "#0284c7" },
  { key: "regular", label: "הודעה רגילה", dotColor: Colors.success },
];

const CATEGORY_META: Record<
  Exclude<NoteCategory, "all">,
  { label: string; bg: string; color: string }
> = {
  delegation: { label: "האצלה", bg: "#f3e8ff", color: "#7e22ce" },
  rabbi_call: {
    label: "שיחה עם ר״מ",
    bg: Colors.goldLight,
    color: Colors.brown,
  },
  yeshiva_update: { label: "עדכון ישיבה", bg: "#e0f2fe", color: "#0369a1" },
  regular: { label: "הודעה", bg: Colors.cardMuted, color: Colors.navy },
};

export default function NotesScreen() {
  const { notes, rabbis, currentUser, sendNote, deleteNote } = useApp();

  const [activeFilter, setActiveFilter] = useState<NoteCategory>("all");
  const [showOlderNotes, setShowOlderNotes] = useState(false);
  const [selectedRabbiId, setSelectedRabbiId] = useState("");
  const [rabbiQuery, setRabbiQuery] = useState("");
  const [rabbiPickerOpen, setRabbiPickerOpen] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);

  const flatListRef = useRef<FlatList<TeamNote>>(null);
  const didInitialScrollRef = useRef(false);

  const sortedRabbis = useMemo(
    () =>
      [...rabbis]
        .filter((r) => r.active !== false)
        .sort((a, b) => a.name.trim().localeCompare(b.name.trim(), "he")),
    [rabbis],
  );

  function normalizeRabbiQuery(raw: string): string {
    const cleaned = raw.trim().replace(/\s+/g, " ");
    if (!cleaned) return "";

    // אם המשתמש מקליד "הרב משה" או "הרב " -> מסירים את "הרב"
    const withoutPrefix = cleaned.replace(/^הרב(?=\s|$)/, "").trim();
    return withoutPrefix;
  }

  const filteredRabbis = useMemo(() => {
    const raw = rabbiQuery.trim();
    if (!raw) return sortedRabbis;

    const normalized = normalizeRabbiQuery(raw);
    // אם המשתמש הקליד רק "הרב", מציגים את כל הרבנים כדי לא למחוק רשימה באמצע הקלדה
    if (!normalized) return sortedRabbis;

    return sortedRabbis.filter((r) => r.name.includes(normalized));
  }, [sortedRabbis, rabbiQuery]);

  const selectedRabbi = useMemo(
    () => sortedRabbis.find((r) => r.id === selectedRabbiId),
    [sortedRabbis, selectedRabbiId],
  );

  const { timeScopedNotes, olderNotesCount } = useMemo(() => {
    const cutoff = Date.now() - TWENTY_FOUR_HOURS_MS;
    const recent = notes.filter((n) => (n.createdAt || 0) >= cutoff);
    const olderCount = notes.length - recent.length;

    return {
      timeScopedNotes: showOlderNotes ? notes : recent,
      olderNotesCount: olderCount,
    };
  }, [notes, showOlderNotes]);

  const visibleNotes = useMemo(() => {
    if (activeFilter === "all") return timeScopedNotes;
    return timeScopedNotes.filter((n) => n.category === activeFilter);
  }, [timeScopedNotes, activeFilter]);

  const scrollToLatest = (animated = true) => {
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToEnd({ animated });
      setShowJumpToLatest(false);
    });
  };

  useEffect(() => {
    if (visibleNotes.length === 0) {
      setShowJumpToLatest(false);
      return;
    }

    const timer = setTimeout(() => {
      scrollToLatest(didInitialScrollRef.current);
      didInitialScrollRef.current = true;
    }, 60);

    return () => clearTimeout(timer);
  }, [visibleNotes.length, activeFilter, showOlderNotes]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const distanceFromBottom =
      contentSize.height - (contentOffset.y + layoutMeasurement.height);
    setShowJumpToLatest(distanceFromBottom > 140);
  };

  const handleSendText = async () => {
    const trimmed = messageText.trim();
    if (!trimmed) return;
    setMessageText("");
    setRabbiPickerOpen(false);
    await sendNote(trimmed, "regular");
    scrollToLatest(true);
  };

  const handleQuickRabbiLog = async () => {
    if (!selectedRabbi) return;
    const rabbiName = selectedRabbi.name;
    setSelectedRabbiId("");
    setRabbiQuery("");
    setRabbiPickerOpen(false);
    await sendNote(
      `דיברתי עם הרב ${rabbiName} היום - לא לדבר איתו יותר`,
      "rabbi_call",
    );
    scrollToLatest(true);
  };

  const handleDeleteMyNote = (item: TeamNote) => {
    if (item.authorId !== currentUser.id) return;

    Alert.alert("מחיקת הודעה", "למחוק את ההודעה ששלחת?", [
      { text: "ביטול", style: "cancel" },
      {
        text: "מחק",
        style: "destructive",
        onPress: async () => {
          try {
            setDeletingId(item.id);
            await deleteNote(item.id);
          } catch (err) {
            console.warn("deleteNote error:", err);
            Alert.alert("שגיאה", "לא ניתן למחוק את ההודעה כרגע.");
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  };

  const renderNoteItem = ({ item }: { item: TeamNote }) => {
    const isMine = item.authorId === currentUser.id;
    const isSystem = item.category === "delegation";
    const meta = CATEGORY_META[item.category] || CATEGORY_META.regular;

    if (isSystem) {
      return (
        <View style={styles.systemNoteCard}>
          <Text style={styles.systemNoteText}>{item.text}</Text>
          <Text style={styles.systemNoteMeta}>
            {item.hebrewDateStr} • {item.timeStr}
          </Text>
        </View>
      );
    }

    return (
      <View style={[styles.bubbleRow, isMine && styles.bubbleRowMine]}>
        <View
          style={[
            styles.bubble,
            isMine ? styles.bubbleMine : styles.bubbleOther,
          ]}
        >
          <View style={styles.bubbleTop}>
            <Text style={styles.authorName}>{item.authorName}</Text>
            <View style={styles.bubbleTopRight}>
              <View style={[styles.catBadge, { backgroundColor: meta.bg }]}>
                <Text style={[styles.catBadgeText, { color: meta.color }]}>
                  {meta.label}
                </Text>
              </View>
              {isMine ? (
                <TouchableOpacity
                  style={styles.deleteNoteBtn}
                  disabled={deletingId === item.id}
                  onPress={() => handleDeleteMyNote(item)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Text style={styles.deleteNoteText}>
                    {deletingId === item.id ? "..." : "מחק"}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
          <Text style={styles.bubbleText}>{item.text}</Text>
          <Text style={styles.bubbleTime}>
            {item.hebrewDateStr} • {item.timeStr}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 84 : 0}
    >
      <View style={styles.filterSection}>
        <View style={styles.filterHeaderRow}>
          <Text style={styles.filterSectionTitle}>
            {showOlderNotes
              ? `כל ההודעות (${visibleNotes.length})`
              : `24 שעות אחרונות (${visibleNotes.length})`}
          </Text>
          {activeFilter !== "all" ? (
            <TouchableOpacity onPress={() => setActiveFilter("all")}>
              <Text style={styles.resetFilterText}>הצג הכול</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipsRow}
        >
          {FILTERS.map((f) => {
            const active = activeFilter === f.key;
            const countForFilter =
              f.key === "all"
                ? timeScopedNotes.length
                : timeScopedNotes.filter((n) => n.category === f.key).length;

            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setActiveFilter(f.key)}
                activeOpacity={0.82}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                {f.dotColor ? (
                  <View
                    style={[
                      styles.filterDot,
                      { backgroundColor: active ? "#ffffff" : f.dotColor },
                    ]}
                  />
                ) : null}
                <Text
                  style={[styles.filterText, active && styles.filterTextActive]}
                >
                  {f.label}
                </Text>
                <View
                  style={[
                    styles.filterCountPill,
                    active && styles.filterCountPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterCountText,
                      active && styles.filterCountTextActive,
                    ]}
                  >
                    {countForFilter}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {olderNotesCount > 0 ? (
        <TouchableOpacity
          style={styles.olderToggleBtn}
          onPress={() => setShowOlderNotes((prev) => !prev)}
        >
          <Text style={styles.olderToggleText}>
            {showOlderNotes
              ? "הצג רק מ-24 השעות האחרונות"
              : `הצג הודעות ישנות יותר (${olderNotesCount})`}
          </Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.listWrapper}>
        <FlatList
          ref={flatListRef}
          data={visibleNotes}
          keyExtractor={(item) => item.id}
          renderItem={renderNoteItem}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          onScroll={handleScroll}
          scrollEventThrottle={16}
          onContentSizeChange={() => {
            if (!didInitialScrollRef.current && visibleNotes.length > 0) {
              scrollToLatest(false);
              didInitialScrollRef.current = true;
            }
          }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                {showOlderNotes
                  ? "אין הודעות להצגה בסינון הנוכחי."
                  : "אין הודעות מה-24 שעות האחרונות."}
              </Text>
            </View>
          }
        />

        {showJumpToLatest && visibleNotes.length > 0 ? (
          <TouchableOpacity
            style={styles.jumpLatestBtn}
            activeOpacity={0.85}
            onPress={() => scrollToLatest(true)}
          >
            <Text style={styles.jumpLatestText}>חדש ↓</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.composerCard}>
        {rabbiPickerOpen ? (
          <ScrollView
            style={styles.rabbiSuggestionsBox}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {filteredRabbis.length === 0 ? (
              <Text style={styles.rabbiEmptyText}>
                לא נמצא ר״מ התואם לחיפוש
              </Text>
            ) : (
              filteredRabbis.map((r) => {
                const active = r.id === selectedRabbiId;
                return (
                  <TouchableOpacity
                    key={r.id}
                    style={[
                      styles.rabbiSuggestionItem,
                      active && styles.rabbiSuggestionItemActive,
                    ]}
                    onPress={() => {
                      setSelectedRabbiId(r.id);
                      setRabbiQuery(r.name);
                      setRabbiPickerOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.rabbiSuggestionText,
                        active && styles.rabbiSuggestionTextActive,
                      ]}
                    >
                      הרב {r.name}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        ) : null}

        <View style={styles.quickActionRow}>
          <View style={styles.rabbiSearchBox}>
            <TextInput
              style={styles.rabbiSearchInput}
              value={rabbiQuery}
              onFocus={() => setRabbiPickerOpen(true)}
              onChangeText={(txt) => {
                setRabbiQuery(txt);
                setRabbiPickerOpen(true);
                if (selectedRabbi && txt.trim() !== selectedRabbi.name) {
                  setSelectedRabbiId("");
                }
              }}
              placeholder="חפש ר״מ..."
              placeholderTextColor={Colors.textMuted}
              textAlign="right"
            />
            {rabbiQuery.length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setRabbiQuery("");
                  setSelectedRabbiId("");
                  setRabbiPickerOpen(false);
                }}
              >
                <Text style={styles.clearSmallText}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            style={[
              styles.quickTemplateBtn,
              !selectedRabbi && styles.quickTemplateDisabled,
            ]}
            disabled={!selectedRabbi}
            onPress={handleQuickRabbiLog}
          >
            <Text style={styles.quickTemplateText} numberOfLines={1}>
              דיברתי עם ר״מ היום - לא לדבר איתו יותר
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.inputRow}>
          <TextInput
            style={styles.textInput}
            placeholder="כתוב הודעה..."
            placeholderTextColor={Colors.textMuted}
            value={messageText}
            onFocus={() => setRabbiPickerOpen(false)}
            onChangeText={setMessageText}
            textAlign="right"
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              !messageText.trim() && styles.sendBtnDisabled,
            ]}
            disabled={!messageText.trim()}
            onPress={handleSendText}
          >
            <Text style={styles.sendBtnText}>שלח</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  filterSection: {
    backgroundColor: Colors.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 6,
  },
  filterHeaderRow: {
    direction: "rtl",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  filterSectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.brown,
    textAlign: "right",
    writingDirection: "rtl",
  },
  resetFilterText: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.navy,
    textDecorationLine: "underline",
    writingDirection: "rtl",
  },
  filterChipsRow: {
    paddingHorizontal: 10,
    gap: 6,
    alignItems: "center",
  },
  filterChip: {
    direction: "rtl",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.navy,
    borderColor: Colors.navy,
  },
  filterDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  filterText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.navy,
    writingDirection: "rtl",
  },
  filterTextActive: {
    color: "#ffffff",
  },
  filterCountPill: {
    backgroundColor: Colors.cardMuted,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  filterCountPillActive: {
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  filterCountText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.brown,
  },
  filterCountTextActive: {
    color: "#ffffff",
  },
  olderToggleBtn: {
    marginHorizontal: 12,
    marginTop: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
  },
  olderToggleText: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.navy,
    writingDirection: "rtl",
  },
  listWrapper: {
    flex: 1,
    position: "relative",
  },
  listContent: {
    padding: 12,
    gap: 10,
    paddingBottom: 24,
  },
  jumpLatestBtn: {
    position: "absolute",
    bottom: 12,
    start: 14,
    backgroundColor: Colors.navy,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.gold,
    elevation: 3,
  },
  jumpLatestText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "800",
  },
  emptyBox: {
    padding: 24,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: "center",
    writingDirection: "rtl",
  },
  systemNoteCard: {
    alignSelf: "center",
    backgroundColor: "#f3e8ff",
    borderColor: "#d8b4fe",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: "92%",
    gap: 2,
  },
  systemNoteText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#581c87",
    textAlign: "center",
    writingDirection: "rtl",
  },
  systemNoteMeta: {
    fontSize: 10,
    color: "#7e22ce",
    textAlign: "center",
    writingDirection: "rtl",
  },
  bubbleRow: {
    direction: "rtl",
    flexDirection: "row",
    justifyContent: "flex-start", // ב-RTL: צד ימין
  },
  bubbleRowMine: {
    justifyContent: "flex-end", // ב-RTL: צד שמאל
  },
  bubble: {
    maxWidth: "84%",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    gap: 4,
  },
  bubbleMine: {
    backgroundColor: Colors.goldLight,
    borderColor: Colors.gold,
  },
  bubbleOther: {
    backgroundColor: Colors.card,
    borderColor: Colors.border,
  },
  bubbleTop: {
    direction: "rtl",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  bubbleTopRight: {
    direction: "rtl",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  authorName: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.navy,
    textAlign: "right",
    writingDirection: "rtl",
  },
  catBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  catBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    writingDirection: "rtl",
  },
  deleteNoteBtn: {
    backgroundColor: Colors.dangerLight,
    borderWidth: 1,
    borderColor: "#f5c2c2",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  deleteNoteText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.danger,
    writingDirection: "rtl",
  },
  bubbleText: {
    fontSize: 13,
    color: Colors.textDark,
    textAlign: "right",
    writingDirection: "rtl",
    lineHeight: 19,
  },
  bubbleTime: {
    fontSize: 10,
    color: Colors.textMuted,
    textAlign: "left",
  },
  composerCard: {
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    padding: 10,
    gap: 8,
  },
  rabbiSuggestionsBox: {
    direction: "rtl",
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    maxHeight: 130,
  },
  rabbiEmptyText: {
    padding: 10,
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: "right",
    writingDirection: "rtl",
  },
  rabbiSuggestionItem: {
    direction: "rtl",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    alignItems: "flex-start", // ב-RTL: צד ימין
  },
  rabbiSuggestionItemActive: {
    backgroundColor: Colors.goldLight,
  },
  rabbiSuggestionText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.navy,
    textAlign: "right",
    writingDirection: "rtl",
  },
  rabbiSuggestionTextActive: {
    color: Colors.brown,
  },
  quickActionRow: {
    direction: "rtl",
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  rabbiSearchBox: {
    direction: "rtl",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 8,
    width: 115,
  },
  rabbiSearchInput: {
    flex: 1,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: "700",
    color: Colors.navy,
    textAlign: "right",
    writingDirection: "rtl",
  },
  clearSmallText: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.textMuted,
    paddingStart: 4,
  },
  quickTemplateBtn: {
    flex: 1,
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: Colors.gold,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: "center",
  },
  quickTemplateDisabled: {
    opacity: 0.45,
  },
  quickTemplateText: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.brown,
    writingDirection: "rtl",
  },
  inputRow: {
    direction: "rtl",
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  textInput: {
    flex: 1,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: Colors.textDark,
    textAlign: "right",
    writingDirection: "rtl",
  },
  sendBtn: {
    backgroundColor: Colors.navy,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  sendBtnDisabled: {
    backgroundColor: "#94a3b8",
  },
  sendBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
});