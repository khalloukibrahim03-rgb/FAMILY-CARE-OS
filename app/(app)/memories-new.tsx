import { useEffect, useRef, useState } from "react";
import { Image, Platform, ScrollView, StyleSheet, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useRouter } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { createMediaMemory, createMemory } from "@/features/memories/api";
import {
  getMaxMemoryMediaBytes,
  MAX_MEMORY_AUDIO_DURATION_SECONDS,
  MAX_MEMORY_VIDEO_DURATION_SECONDS,
  resolveMemoryMediaMimeType,
  type MemoryMediaType,
} from "@/features/memories/media";
import { useInvalidateFamilySpace } from "@/features/memories/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";
import { formatDuration, isValidDateString } from "@/shared/utils/time";
import { todayInTimeZone } from "@/shared/utils/timezone";

type SelectedMemoryMedia = {
  uri: string;
  mimeType: string;
  mediaType: MemoryMediaType;
};

export default function NewMemoryScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { session } = useSession();
  const { family } = useMyFamily();
  const invalidate = useInvalidateFamilySpace();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const recordingStarted = useRef(false);
  const screenActive = useRef(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayInTimeZone(family?.family.timezone ?? "UTC"));
  const [media, setMedia] = useState<SelectedMemoryMedia | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [mediaError, setMediaError] = useState(false);

  useEffect(() => {
    return () => {
      screenActive.current = false;
      if (recorder.isRecording) void recorder.stop();
    };
  }, [recorder]);

  useEffect(() => {
    if (recorderState.isRecording) {
      recordingStarted.current = true;
      return;
    }
    if (recordingStarted.current && recorder.uri) {
      recordingStarted.current = false;
      if (!screenActive.current) return;
      const mimeType = Platform.OS === "web" ? "audio/webm" : "audio/m4a";
      setMedia({ uri: recorder.uri, mimeType, mediaType: "audio" });
      setMediaError(false);
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    }
  }, [recorder, recorderState.isRecording, recorder.uri]);

  async function chooseMedia(mediaType: "photo" | "video") {
    setMediaError(false);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setMediaError(true);
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: mediaType === "photo" ? ["images"] : ["videos"],
        allowsEditing: false,
        quality: 0.85,
        ...(mediaType === "video" ? { videoMaxDuration: MAX_MEMORY_VIDEO_DURATION_SECONDS } : {}),
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      const mimeType = resolveMemoryMediaMimeType(mediaType, asset.mimeType, asset.fileName);
      if (
        !mimeType ||
        !asset.uri ||
        (asset.fileSize != null && asset.fileSize > getMaxMemoryMediaBytes(mediaType)) ||
        (mediaType === "video" && asset.duration != null &&
          asset.duration > MAX_MEMORY_VIDEO_DURATION_SECONDS * 1000)
      ) {
        setMediaError(true);
        return;
      }
      setMedia({ uri: asset.uri, mimeType, mediaType });
    } catch {
      setMediaError(true);
    }
  }

  async function toggleAudioRecording() {
    setMediaError(false);
    try {
      if (recorderState.isRecording) {
        await recorder.stop();
        return;
      }
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setMediaError(true);
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record({ forDuration: MAX_MEMORY_AUDIO_DURATION_SECONDS });
    } catch {
      setMediaError(true);
      if (recorder.isRecording) await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    }
  }

  async function submit() {
    if (!family || !session || !title.trim() || !isValidDateString(date) || recorderState.isRecording) {
      setError(true);
      return;
    }

    setBusy(true);
    setError(false);
    setMediaError(false);
    try {
      const input = {
        familyId: family.family.id,
        userId: session.user.id,
        title,
        description,
        memoryDate: date,
      };
      if (media) {
        await createMediaMemory({ ...input, ...media });
      } else {
        await createMemory(input);
      }
      invalidate();
      router.back();
    } catch {
      if (media) setMediaError(true);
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
        <View style={styles.mediaSection}>
          <AppText variant="bodyStrong" tKey="memories.mediaCaption" />
          <View style={styles.mediaButtons}>
            <Button title={t("memories.choosePhoto")} size="md" variant="secondary"
              disabled={busy || recorderState.isRecording} onPress={() => void chooseMedia("photo")} />
            <Button title={t("memories.chooseVideo")} size="md" variant="secondary"
              disabled={busy || recorderState.isRecording} onPress={() => void chooseMedia("video")} />
            <Button title={t(recorderState.isRecording ? "memories.stopRecording" : "memories.recordAudio")}
              size="md" variant={recorderState.isRecording ? "primary" : "secondary"}
              disabled={busy} onPress={() => void toggleAudioRecording()} />
          </View>
          {recorderState.isRecording ? (
            <AppText color="danger">
              {t("memories.recording")} · {formatDuration(recorderState.durationMillis / 1000)}
            </AppText>
          ) : null}
          {media ? (
            <View style={styles.selectedMedia}>
              {media.mediaType === "photo" ? (
                <Image source={{ uri: media.uri }} resizeMode="cover" style={[styles.preview, { backgroundColor: colors.surfaceMuted }]} />
              ) : (
                <AppText color="textSecondary" tKey={
                  media.mediaType === "video" ? "memories.videoSelected" : "memories.audioSelected"
                } />
              )}
              <Button title={t("memories.removeMedia")} variant="ghost" size="md"
                disabled={busy || recorderState.isRecording} onPress={() => setMedia(null)} />
            </View>
          ) : null}
          <AppText variant="caption" color="textSecondary" tKey="memories.mediaLimit" />
        </View>
        {error ? <AppText color="danger" tKey="common.error" /> : null}
        {mediaError ? <AppText color="danger" tKey="memories.mediaError" /> : null}
        <Button title={t("common.save")} loading={busy} disabled={busy || recorderState.isRecording} onPress={() => void submit()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: theme.spacing.s, paddingBottom: theme.spacing.xxl },
  mediaSection: { gap: theme.spacing.s, marginTop: theme.spacing.s },
  mediaButtons: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.xs },
  selectedMedia: { gap: theme.spacing.s },
  preview: { width: "100%", height: 220, borderRadius: theme.radius.m, backgroundColor: theme.colors.surfaceMuted },
});
