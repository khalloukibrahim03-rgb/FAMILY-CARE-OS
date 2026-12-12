// Composer (§5): text + photos/videos + bounded voice notes on native and web.
import { useEffect, useRef, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from "expo-audio";

import { useSession } from "@/features/auth/hooks";
import { createPost, deletePost, uploadPostMedia, type PendingMedia } from "@/features/council/api";
import { mapCouncilError } from "@/features/council/errors";
import { useInvalidateCouncil } from "@/features/council/hooks";
import { postContentSchema } from "@/features/council/schemas";
import { getCouncilMediaMaxBytes, MAX_COUNCIL_MEDIA_DURATION_SECONDS, MAX_COUNCIL_MEDIA_ITEMS, resolveCouncilMediaMimeType } from "@/features/council/media";
import { useMyFamily } from "@/features/family/hooks";
import { t, type StringKey } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";
import { formatDuration } from "@/shared/utils/time";

// Native recording uses M4A; browser recording uses WebM. Both are allowlisted.
const RECORD_OPTIONS = RecordingPresets.HIGH_QUALITY;

export default function NewPostScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { family } = useMyFamily();
  const { session } = useSession();
  const invalidateCouncil = useInvalidateCouncil();
  const familyId = family?.family.id;
  const uid = session?.user.id;

  const [content, setContent] = useState("");
  const [media, setMedia] = useState<PendingMedia[]>([]);
  const [errorKey, setErrorKey] = useState<StringKey | null>(null);
  const [uploading, setUploading] = useState(false);
  const [cleanupBlocked, setCleanupBlocked] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const recorder = useAudioRecorder(RECORD_OPTIONS);
  const recorderState = useAudioRecorderState(recorder);
  const recordingStarted = useRef(false);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  async function pickMedia() {
    setErrorKey(null);
    if (media.length >= MAX_COUNCIL_MEDIA_ITEMS) {
      setErrorKey("council.error.mediaLimit");
      return;
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        allowsMultipleSelection: true,
        selectionLimit: MAX_COUNCIL_MEDIA_ITEMS - media.length,
        videoMaxDuration: MAX_COUNCIL_MEDIA_DURATION_SECONDS,
        quality: 0.7,
      });
      if (result.canceled) return;

      const additions: PendingMedia[] = [];
      for (const asset of result.assets) {
        const mediaType = asset.type === "video" ? "video" : "image";
        const mimeType = resolveCouncilMediaMimeType(mediaType, asset.mimeType, asset.fileName);
        if (!mimeType) {
          setErrorKey("council.error.mediaFormat");
          return;
        }
        if (asset.fileSize != null && asset.fileSize > getCouncilMediaMaxBytes(mediaType)) {
          setErrorKey("council.error.mediaSize");
          return;
        }
        if (mediaType === "video" && asset.duration != null &&
          asset.duration > MAX_COUNCIL_MEDIA_DURATION_SECONDS * 1000) {
          setErrorKey("council.error.mediaDuration");
          return;
        }
        additions.push({
          uri: asset.uri,
          mimeType,
          mediaType,
          width: asset.width ?? null,
          height: asset.height ?? null,
          durationSeconds: asset.duration != null ? Math.round(asset.duration / 1000) : null,
          fileName: asset.fileName ?? null,
          fileSize: asset.fileSize ?? null,
        });
      }
      if (media.length + additions.length > MAX_COUNCIL_MEDIA_ITEMS) {
        setErrorKey("council.error.mediaLimit");
        return;
      }
      setMedia((prev) => [...prev, ...additions]);
    } catch {
      setErrorKey("council.error.media");
    }
  }

  async function startRecording() {
    setErrorKey(null);
    if (media.length >= MAX_COUNCIL_MEDIA_ITEMS) {
      setErrorKey("council.error.mediaLimit");
      return;
    }
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setErrorKey("council.error.mediaPermission");
        return;
      }
      setElapsed(0);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record({ forDuration: MAX_COUNCIL_MEDIA_DURATION_SECONDS });
      setRecording(true);
    } catch {
      setErrorKey("council.error.media");
      setRecording(false);
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    }
  }

  async function stopRecording() {
    try {
      await recorder.stop();
      setRecording(false);
    } catch {
      setErrorKey("council.error.media");
      setRecording(false);
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    }
  }

  useEffect(() => {
    if (recorderState.isRecording) {
      recordingStarted.current = true;
      return;
    }
    if (recordingStarted.current && recorder.uri) {
      recordingStarted.current = false;
      const mimeType = Platform.OS === "web" ? "audio/webm" : "audio/m4a";
      setMedia((prev) => {
        if (prev.length >= MAX_COUNCIL_MEDIA_ITEMS) return prev;
        return [...prev, {
          uri: recorder.uri as string,
          mimeType,
          mediaType: "audio",
          durationSeconds: Math.min(elapsed, MAX_COUNCIL_MEDIA_DURATION_SECONDS),
          fileSize: null,
        }];
      });
      setRecording(false);
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    }
  }, [elapsed, recorder, recorderState.isRecording, recorder.uri]);

  useEffect(() => () => {
    if (recorder.isRecording) {
      void recorder.stop();
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    }
  }, [recorder]);

  function removeMedia(index: number) {
    setMedia((prev) => prev.filter((_, i) => i !== index));
  }

  async function submit() {
    if (!familyId || !uid || recording || cleanupBlocked) return;
    setErrorKey(null);
    const parsed = postContentSchema.safeParse(content);
    if (!parsed.success) {
      setErrorKey("council.error.contentTooLong");
      return;
    }
    const contentText = parsed.data.trim();
    if (contentText.length === 0 && media.length === 0) {
      setErrorKey("council.error.needContent");
      return;
    }
    setUploading(true);
    let createdPostId: string | null = null;
    try {
      createdPostId = await createPost({
        familyId,
        authorId: uid,
        content: contentText,
      });
      if (media.length > 0) await uploadPostMedia(familyId, createdPostId, media);
      invalidateCouncil();
      router.replace("/council");
    } catch (error) {
      let cleanupFailed = false;
      if (createdPostId) {
        try {
          await deletePost(createdPostId);
        } catch {
          cleanupFailed = true;
        }
      }
      setCleanupBlocked(cleanupFailed);
      setErrorKey(cleanupFailed ? "council.error.cleanup" : mapCouncilError(error));
      setUploading(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="display" tKey="council.composer.title" />
          <AppText variant="body" color="textSecondary" tKey="council.composer.subtitle" />
        </View>

        <Input
          label={t("council.composer.contentPlaceholder")}
          placeholder={t("council.composer.contentPlaceholder")}
          value={content}
          onChangeText={setContent}
          multiline
          style={styles.contentInput}
        />

        <Button
          title={t("council.composer.addMedia")}
          variant="secondary"
          disabled={uploading || recording || cleanupBlocked}
          onPress={() => void pickMedia()}
        />

        {recording ? (
          <Button
            title={t("council.composer.stopRecording") + " (" + formatDuration(elapsed) + ")"}
            variant="danger"
            disabled={uploading}
            onPress={() => void stopRecording()}
          />
        ) : (
          <Button
            title={t("council.composer.recordVoice")}
            variant="secondary"
            disabled={uploading || cleanupBlocked}
            onPress={() => void startRecording()}
          />
        )}
        {recording ? (
          <AppText variant="caption" color="danger" tKey="council.composer.recording" />
        ) : null}

        {media.length > 0 ? (
          <View style={[styles.attached, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText variant="bodyStrong" tKey="council.composer.attached" />
            {media.map((m, i) => (
              <View key={`${m.uri}-${i}`} style={styles.attachedRow}>
                {m.mediaType === "image" ? (
                  <Image source={{ uri: m.uri }} style={styles.thumb} resizeMode="cover" />
                ) : (
                  <View style={[styles.thumb, styles.thumbPill, { backgroundColor: colors.sageSoft }]}>
                    <AppText variant="caption">
                      {m.mediaType === "audio"
                        ? `🎙 ${formatDuration(m.durationSeconds)}`
                        : "🎬"}
                    </AppText>
                  </View>
                )}
                <View style={styles.attachedInfo}>
                  <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                    {m.mimeType}
                  </AppText>
                </View>
                <Button
                  title={t("council.composer.remove")}
                  variant="ghost"
                  size="md"
                  disabled={uploading || recording || cleanupBlocked}
                  onPress={() => removeMedia(i)}
                />
              </View>
            ))}
          </View>
        ) : null}

        {errorKey ? (
          <AppText variant="body" color="danger" accessibilityLiveRegion="polite">
            {t(errorKey)}
          </AppText>
        ) : null}

        {uploading ? (
          <AppText variant="body" color="textSecondary" tKey="council.uploading" />
        ) : null}

        <Button
          title={t("council.composer.submit")}
          loading={uploading}
          disabled={uploading || recording || cleanupBlocked}
          onPress={() => void submit()}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: theme.spacing.m,
    paddingBottom: theme.spacing.xxl,
  },
  header: { gap: theme.spacing.s, marginTop: theme.spacing.l },
  contentInput: { minHeight: 120 },
  attached: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.m,
    gap: theme.spacing.s,
  },
  attachedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.m,
  },
  attachedInfo: { flex: 1 },
  thumb: { width: 64, height: 64, borderRadius: theme.radius.m },
  thumbPill: {
    backgroundColor: theme.colors.sageSoft,
    alignItems: "center",
    justifyContent: "center",
  },
});
