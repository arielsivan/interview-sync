import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from "react-native";
import { Colors } from "../theme/colors";
import { Yeshiva } from "../types";

interface Props {
  yeshivot: Yeshiva[];
  selectedYeshivaId: string;
  onSelectYeshiva: (yeshiva: Yeshiva) => void;
}

export const YeshivaSelector: React.FC<Props> = ({
  yeshivot,
  selectedYeshivaId,
  onSelectYeshiva,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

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

  const handleSelect = (yeshiva: Yeshiva) => {
    onSelectYeshiva(yeshiva);
    setSearchQuery(yeshiva.name);
    setIsOpen(false);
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

      <View style={styles.inputWrapper}>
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
        <ScrollView
          style={styles.suggestionsBox}
          contentContainerStyle={styles.suggestionsContent}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
        >
          {filteredSuggestions.length === 0 ? (
            <Text style={styles.emptyText}>לא נמצאה ישיבה התואמת לחיפוש</Text>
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
    textAlign: "right",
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
    textAlign: "right",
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
    maxHeight: 145,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    direction: "rtl",
  },
  suggestionsContent: {
    paddingVertical: 2,
    direction: "rtl",
  },
  emptyText: {
    padding: 10,
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: "right",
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
    textAlign: "right",
    writingDirection: "rtl",
  },
  yeshivaNameSelected: {
    color: Colors.brown,
  },
  coordSub: {
    fontSize: 11,
    color: Colors.brown,
    textAlign: "right",
    writingDirection: "rtl",
  },
});
