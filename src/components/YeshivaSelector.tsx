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
import { Yeshiva } from "../types";

interface Props {
  yeshivot: Yeshiva[];
  selectedYeshivaId: string;
  onSelectYeshiva: (yeshiva: Yeshiva) => void;
}

const DEFAULT_LIST_HEIGHT = 145;
const MIN_LIST_HEIGHT = 80;
const MAX_LIST_HEIGHT = 220;

export const YeshivaSelector: React.FC<Props> = ({
  yeshivot,
  selectedYeshivaId,
  onSelectYeshiva,
}) => {
  // אם כבר נבחרה ישיבה (למשל בעריכה), מציגים את שמה בשדה
  const [searchQuery, setSearchQuery] = useState(
    () => yeshivot.find((y) => y.id === selectedYeshivaId)?.name ?? "",
  );
  const [isOpen, setIsOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [maxListHeight, setMaxListHeight] = useState(DEFAULT_LIST_HEIGHT);

  const wrapperRef = useRef<ComponentRef<typeof View>>(null);

  const sortedYeshivot = useMemo(() => {
    return [...yeshivot].sort((a, b) =>
      a.name.trim().localeCompare(b.name.trim(), "he"),
    );
  }, [yeshivot]);

  const filteredSuggestions = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return sortedYeshivot;
    return sortedYeshivot.filter((y) => y.name.includes(q));
  }, [sortedYeshivot, searchQuery]);

  const selectedYeshiva = useMemo(
    () => sortedYeshivot.find((y) => y.id === selectedYeshivaId),
    [sortedYeshivot, selectedYeshivaId],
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

  const handleSelect = (yeshiva: Yeshiva) => {
    onSelectYeshiva(yeshiva);
    setSearchQuery(yeshiva.name);
    closeList();
  };

  const handleChangeText = (text: string) => {
    setSearchQuery(text);
    setIsOpen(true);
    if (selectedYeshiva && text.trim() !== selectedYeshiva.name) {
      onSelectYeshiva({
        id: "",
        name: "",
        coordinatorName: "",
        coordinatorId: "",
        targetStudents: 0,
        createdAt: 0,
      });
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>בחר ישיבה:</Text>

      <View ref={wrapperRef} collapsable={false} style={styles.inputWrapper}>
        <TextInput
          style={styles.input}
          value={searchQuery}
          onChangeText={handleChangeText}
          onFocus={() => setIsOpen(true)}
          placeholder="הקלד שם ישיבה (א״ב)..."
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
              {filteredSuggestions.length} ישיבות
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
              <Text style={styles.emptyText}>
                לא נמצאה ישיבה התואמת לחיפוש
              </Text>
            ) : (
              filteredSuggestions.map((yeshiva) => {
                const isSelected = yeshiva.id === selectedYeshivaId;
                return (
                  <TouchableOpacity
                    key={yeshiva.id}
                    style={[
                      styles.suggestionRow,
                      isSelected && styles.suggestionRowSelected,
                    ]}
                    onPress={() => handleSelect(yeshiva)}
                  >
                    <View style={styles.suggestionMain}>
                      <Text
                        style={[
                          styles.yeshivaName,
                          isSelected && styles.yeshivaNameSelected,
                        ]}
                      >
                        {yeshiva.name}
                      </Text>
                      <Text style={styles.coordSub}>
                        אחראי: {yeshiva.coordinatorName || "לא הוגדר"}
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
    zIndex: 9,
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
    flexDirection: "row", // עם direction: 'rtl' זה מסדר מימין לשמאל
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    alignItems: "center",
  },
  suggestionRowSelected: {
    backgroundColor: Colors.goldLight,
  },
  suggestionMain: {
    flex: 1,
    gap: 2,
    alignItems: "flex-start", // ב-RTL, flex-start = צד ימין
  },
  yeshivaName: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.navy,
    textAlign: "left",
    writingDirection: "rtl",
  },
  yeshivaNameSelected: {
    color: Colors.brown,
  },
  coordSub: {
    fontSize: 11,
    color: Colors.brown,
    textAlign: "left",
    writingDirection: "rtl",
  },
});