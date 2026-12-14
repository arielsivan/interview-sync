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
import { Rabbi } from "../types";

interface Props {
  rabbis: Rabbi[];
  selectedRabbiId: string;
  onSelectRabbi: (rabbi: Rabbi) => void;
}

export const RabbiSelector: React.FC<Props> = ({
  rabbis,
  selectedRabbiId,
  onSelectRabbi,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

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

  const handleSelect = (rabbi: Rabbi) => {
    onSelectRabbi(rabbi);
    setSearchQuery(rabbi.name);
    setIsOpen(false);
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

      <View style={styles.inputWrapper}>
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
        <ScrollView
          style={styles.suggestionsBox}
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
    textAlign: "right",
    writingDirection: "rtl",
  },
  inputWrapper: {
    flexDirection: "row-reverse",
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
    textAlign: "right",
    writingDirection: "rtl",
  },
  rabbiNameSelected: {
    color: Colors.brown,
  },
  availNote: {
    fontSize: 11,
    color: Colors.brown,
    textAlign: "right",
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
    textAlign: "right",
    writingDirection: "rtl",
  },
});
