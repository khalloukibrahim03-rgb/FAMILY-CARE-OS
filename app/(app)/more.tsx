import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { t } from "@/shared/i18n";
import { useMyFamily } from "@/features/family/hooks";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

const sections = [
  { title: "more.section.care", items: [{ label: "nav.parent", route: "/parent" }, { label: "calendar.title", route: "/calendar" }, { label: "appointments.title", route: "/appointments" }, { label: "medications.title", route: "/medications" }] },
  { title: "more.section.family", items: [{ label: "council.title", route: "/council" }, { label: "nav.notifications", route: "/notifications" }, { label: "family.inviteMembers", route: "/invitations" }] },
  { title: "more.section.account", items: [{ label: "nav.settings", route: "/settings" }, { label: "nav.feedback", route: "/feedback" }] },
] as const;

export default function MoreScreen() {
  const router = useRouter();
  const { family } = useMyFamily();
  const { colors } = useAppTheme();
  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="display">{t("nav.more")}</AppText>
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <AppText variant="caption" color="textSecondary">{t(section.title as never)}</AppText>
            <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {section.items.filter((item) => item.route !== "/invitations" || family?.role === "owner" || family?.role === "admin").map((item) => (
                <Pressable key={item.route} accessibilityRole="button" onPress={() => router.push(item.route as never)} style={({ pressed }) => [styles.item, { borderBottomColor: colors.border }, pressed && styles.pressed]}>
                  <AppText variant="bodyStrong">{t(item.label as never)}</AppText>
                  <AppText color="textSecondary">›</AppText>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: theme.spacing.l, gap: theme.spacing.l, paddingBottom: theme.spacing.xxl },
  section: { gap: theme.spacing.s },
  group: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.l, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border, overflow: "hidden" },
  item: { minHeight: 56, paddingHorizontal: theme.spacing.m, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  pressed: { opacity: 0.65 },
});
