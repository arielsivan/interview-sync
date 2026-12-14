import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Colors } from '../theme/colors';

export type NoticeVariant = 'info' | 'warning' | 'danger' | 'success';

export interface NoticeAction {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void | Promise<void>;
}

interface NoticeModalProps {
  visible: boolean;
  title: string;
  message: string;
  variant?: NoticeVariant;
  actions?: NoticeAction[];
  onClose: () => void;
}

const VARIANT_ACCENT: Record<
  NoticeVariant,
  { badgeBg: string; badgeText: string; badgeLabel: string }
> = {
  info: {
    badgeBg: Colors.navyLight || '#e2e8f0',
    badgeText: Colors.navy,
    badgeLabel: 'הודעה',
  },
  warning: {
    badgeBg: Colors.goldLight,
    badgeText: Colors.brown,
    badgeLabel: 'שים לב',
  },
  danger: {
    badgeBg: Colors.dangerLight,
    badgeText: Colors.danger,
    badgeLabel: 'שגיאה / אזהרה',
  },
  success: {
    badgeBg: '#dcfce7',
    badgeText: '#166534',
    badgeLabel: 'בוצע',
  },
};

export const NoticeModal: React.FC<NoticeModalProps> = ({
  visible,
  title,
  message,
  variant = 'info',
  actions,
  onClose,
}) => {
  const accent = VARIANT_ACCENT[variant];
  const resolvedActions: NoticeAction[] =
    actions && actions.length > 0
      ? actions
      : [{ text: 'אישור', style: 'default', onPress: onClose }];

  const handleActionPress = async (action: NoticeAction) => {
    onClose();
    if (action.onPress) {
      await action.onPress();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={[styles.badge, { backgroundColor: accent.badgeBg }]}>
              <Text style={[styles.badgeText, { color: accent.badgeText }]}>
                {accent.badgeLabel}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.closeX}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.actionsRow}>
            {resolvedActions.map((action, idx) => {
              const isDestructive = action.style === 'destructive';
              const isCancel = action.style === 'cancel';

              return (
                <TouchableOpacity
                  key={`${action.text}-${idx}`}
                  activeOpacity={0.82}
                  onPress={() => handleActionPress(action)}
                  style={[
                    styles.actionBtn,
                    isCancel && styles.cancelBtn,
                    isDestructive && styles.destructiveBtn,
                    !isCancel && !isDestructive && styles.primaryBtn,
                  ]}
                >
                  <Text
                    style={[
                      styles.actionText,
                      isCancel && styles.cancelText,
                      isDestructive && styles.destructiveText,
                      !isCancel && !isDestructive && styles.primaryText,
                    ]}
                  >
                    {action.text}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  closeX: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textMuted,
    textAlign: 'right',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.navy,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  message: {
    fontSize: 13,
    lineHeight: 20,
    color: Colors.textDark,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  actionsRow: {
    flexDirection: 'row-reverse',
    gap: 8,
    marginTop: 6,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    backgroundColor: Colors.navy,
  },
  cancelBtn: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  destructiveBtn: {
    backgroundColor: Colors.dangerLight,
    borderWidth: 1,
    borderColor: '#f5c2c2',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  primaryText: {
    color: '#ffffff',
  },
  cancelText: {
    color: Colors.brown,
  },
  destructiveText: {
    color: Colors.danger,
  },
});