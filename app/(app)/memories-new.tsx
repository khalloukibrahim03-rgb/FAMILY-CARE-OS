import { useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { createMemory, createPhotoMemory } from "@/features/memories/api";
import { useInvalidateFamilySpace } from "@/features/memories/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";
import { todayInTimeZone } from "@/shared/utils/timezone";
import { isValidDateString } from "@/shared/utils/time";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const SUPPORTED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"];

function resolveMimeType(asset: ImagePicker.ImagePickerAsset): string | null {
  const supplied = asset.mimeType?.toLowerCase();
  if (supplied && SUPPORTED_PHOTO_TYPES.includes(supplied)) return supplied;

  const extension = asset.fileName?.split(".").pop()?.toLowerCase();
  const byExtension: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    heic: "image/heic",
  };
  const inferred = extension ? byExtension[extension] : undefined;
  return inferred ?? null;
}

export default function NewMemoryScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { family } = useMyFamily();
  const invalidate = useInvalidateFamilySpace();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayInTimeZone(family?.family.timezone ?? "UTC"));
  const [photo, setPhoto] = useState<{ uri: string; mimeType: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  async function choosePhoto() {
    setPhotoError(false);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPhotoError(true);
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.85,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      const mimeType = resolveMimeType(asset);
      if (!mimeType || !asset.uri || (asset.fileSize != null && asset.fileSize > MAX_PHOTO_BYTES)) {
        setPhotoError(true);
        return;
      }
      setPhoto({ uri: asset.uri, mimeType });
    } catch {
      setPhotoError(true);
    }
  }

  async function submit() {
    if (!family || !session || !title.trim() || !isValidDateString(date)) {
      setError(true);
      return;
    }

    setBusy(true);
    setError(false);
    try {
      const input = {
        familyId: family.family.id,
        userId: session.user.id,
        title,
        description,
        memoryDate: date,
      };
      if (photo) {
        await createPhotoMemory({ ...input, ...photo });
      } else {
        await createMemory(input);
      }
      invalidate();
      router.back();
    } catch {
      if (photo) setPhotoError(true);
      else setError(true);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Button title={t("common.back")} variant="ghost" onPress={() => router.back()} />
        <AppText variant="display" tKey="memories.newTitle" />
        <Input label={t("memories.titleField")} value={title} onChangeText={setTitle} maxLength={200} />
        <Input label={t("memories.date")} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
        <Input label={t("memories.description")} value={description} onChangeText={setDescription} multiline maxLength={2000} />
        <View style={styles.photoSection}>
          <AppText variant="bodyStrong" tKey="memories.photoCaption" />
          <Button title={t("memories.choosePhoto")} variant="secondary" onPress={() => void choosePhoto()} />
          {photo ? (
            <View style={styles.previewBlock}>
              <Image source={{ uri: photo.uri }} resizeMode="cover" style={styles.preview} />
              <Button title={t("memories.removePhoto")} variant="ghost" size="md" onPress={() => setPhoto(null)} />
            </View>
          ) : null}
          <AppText variant="caption" color="textSecondary" tKey="memories.photoLimit" />
        </View>
        {error ? <AppText color="danger" tKey="common.error" /> : null}
        {photoError ? <AppText color="danger" tKey="memories.photoError" /> : null}
        <Button title={t("common.save")} loading={busy} disabled={busy} onPress={() => void submit()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: theme.spacing.s, paddingBottom: theme.spacing.xxl },
  photoSection: { gap: theme.spacing.s, marginTop: theme.spacing.s },
  previewBlock: { gap: theme.spacing.s },
  preview: { width: "100%", height: 220, borderRadius: theme.radius.m, backgroundColor: theme.colors.surfaceMuted },
});
