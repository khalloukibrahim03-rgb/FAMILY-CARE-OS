import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { createMemory } from "@/features/memories/api";
import { useInvalidateFamilySpace } from "@/features/memories/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";
import { todayInTimeZone } from "@/shared/utils/timezone";
import { isValidDateString } from "@/shared/utils/time";

export default function NewMemoryScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { family } = useMyFamily();
  const invalidate = useInvalidateFamilySpace();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayInTimeZone(family?.family.timezone ?? "UTC"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function submit() {
    if (!family || !session || !title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { setError(true); return; }
    setBusy(true); setError(false);
    try {
      await createMemory({ familyId: family.family.id, userId: session.user.id, title, description, memoryDate: date });
      invalidate(); router.back();
    } catch { setError(true); setBusy(false); }
  }

  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <Button title={t("common.back")} variant="ghost" onPress={() => router.back()} />
    <AppText variant="display" tKey="memories.newTitle" />
    <Input label={t("memories.titleField")} value={title} onChangeText={setTitle} maxLength={200} />
    <Input label={t("memories.date")} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
    <Input label={t("memories.description")} value={description} onChangeText={setDescription} multiline maxLength={2000} />
    {error ? <AppText color="danger" tKey="common.error" /> : null}
    <Button title={t("common.save")} loading={busy} disabled={busy} onPress={() => void submit()} />
  </ScrollView></Screen>;
}
const styles = StyleSheet.create({ content: { gap: theme.spacing.s, paddingBottom: theme.spacing.xxl } });
