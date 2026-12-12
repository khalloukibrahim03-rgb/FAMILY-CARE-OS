import { useState } from "react";
import { Alert, Image, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useMyFamily } from "@/features/family/hooks";
import { useSession } from "@/features/auth/hooks";
import { useMemories, useInvalidateFamilySpace } from "@/features/memories/hooks";
import { deleteMemory } from "@/features/memories/api";
import { MemoryAudioPreview, MemoryVideoPreview } from "@/features/memories/MemoryMediaPreview";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { Skeleton } from "@/shared/ui/Skeleton";
import { AppText } from "@/shared/ui/Text";

export default function MemoriesScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { family } = useMyFamily();
  const { session } = useSession();
  const query = useMemories(family?.family.id);
  const invalidate = useInvalidateFamilySpace();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);

  async function remove(id: string) {
    setBusy(id); setError(false);
    try { await deleteMemory(id); invalidate(); }
    catch { setError(true); }
    finally { setBusy(null); }
  }

  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <Button title={t("common.back")} variant="ghost" onPress={() => router.back()} />
    <AppText variant="display" tKey="memories.title" />
    <AppText color="textSecondary" tKey="memories.subtitle" />
    <View style={[styles.note, { backgroundColor: colors.sageSoft }]}><AppText color="textSecondary" tKey="memories.mediaNote" /></View>
    <Button title={t("memories.new")} onPress={() => router.push("/memories-new")} />
    {error ? <AppText color="danger" tKey="common.error" /> : null}
    {query.isPending ? <><Skeleton height={110} /><Skeleton height={110} /></> :
      query.isError ? (
        <View style={[styles.empty, { backgroundColor: colors.surface }]}>
          <AppText color="danger" tKey="memories.loadError" />
          <Button title={t("common.retry")} variant="secondary" onPress={() => void query.refetch()} loading={query.isFetching} />
        </View>
      ) : !query.data?.length ? <View style={[styles.empty, { backgroundColor: colors.surface }]}><AppText color="textSecondary" tKey="memories.empty" /></View> :
      query.data.map(item => <View key={item.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {item.mediaType === "photo" && item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} accessibilityLabel={item.title} resizeMode="cover" style={[styles.memoryImage, { backgroundColor: colors.surfaceMuted }]} />
        ) : null}
        {item.mediaType === "video" && item.mediaUrl ? (
          <MemoryVideoPreview uri={item.mediaUrl} />
        ) : null}
        {item.mediaType === "audio" && item.mediaUrl ? (
          <MemoryAudioPreview uri={item.mediaUrl} />
        ) : null}
        <AppText variant="heading">{item.title}</AppText>
        <AppText variant="caption" color="textSecondary">{item.memoryDate}</AppText>
        {item.description ? <AppText>{item.description}</AppText> : null}
        {session?.user.id === item.createdBy || family?.role === "owner" || family?.role === "admin" ? (
          <Button title={t("memories.delete")} size="md" variant="ghost" loading={busy === item.id}
            onPress={() => Alert.alert(t("memories.deleteTitle"), t("memories.deleteConfirm"), [
              { text: t("common.cancel"), style: "cancel" },
              { text: t("memories.delete"), style: "destructive", onPress: () => void remove(item.id) },
            ])} />
        ) : null}
      </View>)}
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({
  content: { gap: theme.spacing.m, paddingBottom: theme.spacing.xxl },
  note: { backgroundColor: theme.colors.sageSoft, borderRadius: theme.radius.m, padding: theme.spacing.m },
  empty: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.l, padding: theme.spacing.l, alignItems: "center" },
  card: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.l, borderWidth: 1, borderColor: theme.colors.border, padding: theme.spacing.m, gap: theme.spacing.s },
  memoryImage: { width: "100%", height: 220, borderRadius: theme.radius.m, backgroundColor: theme.colors.surfaceMuted },
});
