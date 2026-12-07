import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { createFamilyEvent } from "@/features/memories/api";
import { useInvalidateFamilySpace } from "@/features/memories/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";
import { isValidDateString } from "@/shared/utils/time";
import { View } from "react-native";

export default function NewFamilyEventScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { family } = useMyFamily();
  const invalidate = useInvalidateFamilySpace();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [type, setType] = useState<"birthday" | "anniversary" | "visit" | "refill" | "other">("other");
  const [recurrence, setRecurrence] = useState<"none" | "yearly">("none");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function submit() {
    if (!family || !session || !title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { setError(true); return; }
    setBusy(true); setError(false);
    try {
      await createFamilyEvent({ familyId: family.family.id, userId: session.user.id, title, eventType: type, eventDate: date, recurrence, notes });
      invalidate(); router.back();
    } catch { setError(true); setBusy(false); }
  }

  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <Button title={t("common.back")} variant="ghost" onPress={() => router.back()} />
    <AppText variant="display" tKey="calendar.newTitle" />
    <Input label={t("calendar.titleField")} value={title} onChangeText={setTitle} maxLength={200} />
    <Input label={t("calendar.date")} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
    <AppText variant="bodyStrong">{t("calendar.type")}</AppText>
    <View style={styles.typeOptions}>
      {(["birthday", "anniversary", "visit", "refill", "other"] as const).map((value) => (
        <Button key={value} title={t(`calendar.type.${value}`)} size="md"
          variant={type === value ? "primary" : "secondary"} onPress={() => setType(value)} />
      ))}
    </View>
    <Button title={t(recurrence === "none" ? "calendar.once" : "calendar.yearly")} variant="secondary"
      onPress={() => setRecurrence(v => v === "none" ? "yearly" : "none")} />
    <Input label={t("calendar.notes")} value={notes} onChangeText={setNotes} multiline maxLength={500} />
    {error ? <AppText color="danger" tKey="common.error" /> : null}
    <Button title={t("common.save")} loading={busy} disabled={busy} onPress={() => void submit()} />
  </ScrollView></Screen>;
}
const styles = StyleSheet.create({ content: { gap: theme.spacing.s, paddingBottom: theme.spacing.xxl },
  typeOptions: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.xs } });
