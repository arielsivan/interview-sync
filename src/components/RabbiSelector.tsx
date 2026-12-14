import React, {
    ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Keyboard,
  Platform,
  Dimensions,
} from "react-native";
import { Colors } from "../theme/colors";
import { Rabbi } from "../types";

interface Props {
  rabbis: Rabbi[];
  selectedRabbiId: string;
  onSelectRabbi: (rabbi: Rabbi) => void;
}

const DEFAULT_LIST_HEIGHT = 145;
const MIN_LIST_HEIGHT = 80;
const MAX_LIST_HEIGHT = 220;

export const RabbiSelector: React.FC<Props> = ({
  rabbis,
  selectedRabbiId,
  onSelectRabbi,
}) => {
  // אם כבר נבחר ר״מ (למשל בעריכה), מציגים את שמו בשדה
  const [searchQuery, setSearchQuery] = useState(
    () => rabbis.find((r) => r.id === selectedRabbiId)?.name ?? "",
  );
  const [isOpen, setIsOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [maxListHeight, setMaxListHeight] = useState(DEFAULT_LIST_HEIGHT);

  const wrapperRef = useRef<ComponentRef<typeof View>>(null);

  const sortedRabbis = useMemo(() => {
    return [...rabbis]
      .filter((r) => r.active !== false)
      .sort((a, b) => a.name.trim().localeCompare(b.name.trim(), "he"));
  }, [rabbis]);

  function normalizeRabbiQuery(raw: string): string {
    const cleaned = raw.trim().replace(/\s+/g, " ");
    if (!cleaned) return "";

    // אם המשתמש מקליד "הרב משה" או "הרב " -> מסירים את "הרב"
    const withoutPrefix = cleaned.replace(/^הרב(?=\s|$)/, "").trim();
    return withoutPrefix;
  }

  const filteredSuggestions = useMemo(() => {
    const raw = searchQuery.trim();
    if (!raw) return sortedRabbis;

    const normalized = normalizeRabbiQuery(raw);
    // אם המשתמש הקליד רק "הרב", מציגים את כל הרבנים כדי לא למחוק רשימה באמצע הקלדה
    if (!normalized) return sortedRabbis;

    return sortedRabbis.filter((r) => r.name.includes(normalized));
  }, [sortedRabbis, searchQuery]);

  const selectedRabbi = useMemo(
    () => sortedRabbis.find((r) => r.id === selectedRabbiId),
    [sortedRabbis, selectedRabbiId],
  );

  // ---- מעקב אחרי המקלדת, כדי שהרשימה לא תיחבא מאחוריה ----
  useEffect(() => {
    const showEvt =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvt, (e) =>
      setKeyboardHeight(e.endCoordinates?.height ?? 0),
    );
    const hideSub = Keyboard.addListener(hideEvt, () => setKeyboardHeight(0));

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // גובה הרשימה = המקום שנשאר בין שדה החיפוש לראש המקלדת
  const recomputeListHeight = useCallback(() => {
    wrapperRef.current?.measureInWindow((_x, y, _w, h) => {
      const windowHeight = Dimensions.get("window").height;
      const available = windowHeight - keyboardHeight - (y + h) - 56; // 56 = כותרת הרשימה + שוליים
      setMaxListHeight(
        Math.max(MIN_LIST_HEIGHT, Math.min(MAX_LIST_HEIGHT, available)),
      );
    });
  }, [keyboardHeight]);

  useEffect(() => {
    if (!isOpen) return;
    recomputeListHeight();
    // מדידה חוזרת אחרי שהמסך הספיק לזוז בגלל המקלדת
    const t = setTimeout(recomputeListHeight, 150);
    return () => clearTimeout(t);
  }, [isOpen, keyboardHeight, recomputeListHeight]);

  const closeList = () => {
    setIsOpen(false);
    Keyboard.dismiss();
  };

  const handleSelect = (rabbi: Rabbi) => {
    onSelectRabbi(rabbi);
    setSearchQuery(rabbi.name);
    closeList();
  };

  const handleChangeText = (text: string) => {
    setSearchQuery(text);
    setIsOpen(true);
    if (selectedRabbi && text.trim() !== selectedRabbi.name) {
      onSelectRabbi({
        id: "",
        name: "",
        availabilityNotes: "",
        priority: 1,
        active: true,
      });
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>בחר ר״מ בוחן:</Text>

      <View ref={wrapperRef} collapsable={false} style={styles.inputWrapper}>
        <TextInput
          style={styles.input}
          value={searchQuery}
          onChangeText={handleChangeText}
          onFocus={() => setIsOpen(true)}
          placeholder="הקלד שם ר״מ (א״ב)..."
          placeholderTextColor={Colors.textMuted}
          textAlign="right"
        />

        {searchQuery.length > 0 ? (
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={() => {
              setSearchQuery("");
              setIsOpen(true);
            }}
          >
            <Text style={styles.clearBtnText}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {isOpen ? (
        <View style={styles.suggestionsBox}>
          <View style={styles.suggestionsHeader}>
            <Text style={styles.suggestionsCount}>
              {filteredSuggestions.length} ר״מים
            </Text>
            <TouchableOpacity
              onPress={closeList}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            >
              <Text style={styles.closeText}>סגור ✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ maxHeight: maxListHeight }}
            contentContainerStyle={styles.suggestionsContent}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {filteredSuggestions.length === 0 ? (
              <Text style={styles.emptyText}>לא נמצא ר״מ התואם לחיפוש</Text>
            ) : (
              filteredSuggestions.map((rabbi) => {
                const isSelected = rabbi.id === selectedRabbiId;
                return (
                  <TouchableOpacity
                    key={rabbi.id}
                    style={[
                      styles.suggestionRow,
                      isSelected && styles.suggestionRowSelected,
                    ]}
                    onPress={() => handleSelect(rabbi)}
                  >
                    <View style={styles.suggestionMain}>
                      <Text
                        style={[
                          styles.rabbiName,
                          isSelected && styles.rabbiNameSelected,
                        ]}
                      >
                        הרב {rabbi.name}
                      </Text>
                      {rabbi.availabilityNotes ? (
                        <Text style={styles.availNote} numberOfLines={1}>
                          {rabbi.availabilityNotes}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.priorityPill}>
                      <Text style={styles.priorityText}>
                        {rabbi.priority === 1
                          ? "גבוה"
                          : rabbi.priority === 2
                            ? "בינוני"
                            : "נמוך"}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 6,
    zIndex: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.navy,
    textAlign: "left",
    writingDirection: "rtl",
  },
  inputWrapper: {
    direction: "rtl",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 14,
    color: Colors.textDark,
    textAlign: "left",
    writingDirection: "rtl",
  },
  clearBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    marginStart: 4,
  },
  clearBtnText: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.textMuted,
  },
  suggestionsBox: {
    direction: "rtl",
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    overflow: "hidden",
  },
  suggestionsHeader: {
    direction: "rtl",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: Colors.cardMuted,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  suggestionsCount: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.brown,
    writingDirection: "rtl",
  },
  closeText: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.navy,
    writingDirection: "rtl",
  },
  suggestionsContent: {
    paddingVertical: 2,
    direction: "rtl",
  },
  emptyText: {
    padding: 10,
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: "left",
    writingDirection: "rtl",
  },
  suggestionRow: {
    direction: "rtl",
    flexDirection: "row", // עם direction: "rtl" זה מסדר מימין לשמאל
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 8,
  },
  suggestionRowSelected: {
    backgroundColor: Colors.goldLight,
  },
  suggestionMain: {
    flex: 1,
    gap: 2,
    alignItems: "flex-start", // ב-RTL, flex-start = צד ימין
  },
  rabbiName: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.navy,
    textAlign: "left",
    writingDirection: "rtl",
  },
  rabbiNameSelected: {
    color: Colors.brown,
  },
  availNote: {
    fontSize: 11,
    color: Colors.brown,
    textAlign: "left",
    writingDirection: "rtl",
  },
  priorityPill: {
    backgroundColor: Colors.cardMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  priorityText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.navy,
    textAlign: "left",
    writingDirection: "rtl",
  },
});