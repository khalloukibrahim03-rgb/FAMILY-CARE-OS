import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFeedbackSubmissions } from "@/features/feedback/hooks";
import {
  mapFeedbackError,
  submitAppRating,
  submitAnonymousFeedback,
  submitBugReport,
  submitFeatureRequest,
  submitGeneralFeedback,
} from "@/features/feedback/api";
import {
  bugReportSchema,
  featureRequestSchema,
  generalFeedbackSchema,
  ratingSchema,
  type FeedbackKind,
} from "@/features/feedback/schemas";
import { t, type StringKey } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

const kinds: FeedbackKind[] = ["general", "feature", "bug", "rating"];

export default function FeedbackScreen() {
  const { colors } = useAppTheme();
  const { colors } = useAppTheme();
  const router = useRouter();
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const history = useMyFeedbackSubmissions(userId);

  function refreshHistory() {
    if (userId) void queryClient.invalidateQueries({ queryKey: ["myFeedbackSubmissions", userId] });
  }
  const [kind, setKind] = useState<FeedbackKind>("general");
  const [message, setMessage] = useState("");
  const [title, setTitle] = useState("");
  const [rating, setRating] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [success, setSuccess] = useState(false);
  const [anonymous, setAnonymous] = useState(!userId);

  useEffect(() => {
    if (!userId) setAnonymous(true);
  }, [userId]);

  async function submit() {
    const submitAnonymously = anonymous && kind !== "rating";
    if ((!userId && !submitAnonymously) || busy) return;
    setError(null);
    setSuccess(false);

    if (kind === "general") {
      const parsed = generalFeedbackSchema.safeParse({ message });
      if (!parsed.success) {
        setError((parsed.error.issues[0]?.message ?? "common.error") as StringKey);
        return;
      }
      setBusy(true);
      try {
        if (submitAnonymously) {
          await submitAnonymousFeedback({ kind: "general", message: parsed.data.message });
        } else {
          await submitGeneralFeedback({ userId: userId as string, message: parsed.data.message });
        }
        setSuccess(true);
        setMessage("");
        if (!submitAnonymously) refreshHistory();
      } catch (error) {
        setError(mapFeedbackError(error));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (kind === "feature" || kind === "bug") {
      const schema = kind === "feature" ? featureRequestSchema : bugReportSchema;
      const parsed = schema.safeParse({ title, description: message });
      if (!parsed.success) {
        setError((parsed.error.issues[0]?.message ?? "common.error") as StringKey);
        return;
      }
      setBusy(true);
      try {
        if (submitAnonymously) {
          await submitAnonymousFeedback({
            kind,
            title: parsed.data.title,
            description: parsed.data.description,
          });
        } else if (kind === "feature") {
          await submitFeatureRequest({ userId: userId as string, title: parsed.data.title, description: parsed.data.description });
        } else {
          await submitBugReport({ userId: userId as string, title: parsed.data.title, description: parsed.data.description });
        }
        setSuccess(true);
        setTitle("");
        setMessage("");
        if (!submitAnonymously) refreshHistory();
      } catch (error) {
        setError(mapFeedbackError(error));
      } finally {
        setBusy(false);
      }
      return;
    }

    const parsed = ratingSchema.safeParse({ rating, comment: message });
    if (!parsed.success) {
      setError((parsed.error.issues[0]?.message ?? "common.error") as StringKey);
      return;
    }
    setBusy(true);
    try {
      await submitAppRating({ userId: userId as string, rating: parsed.data.rating, comment: parsed.data.comment });
      setSuccess(true);
      setMessage("");
      refreshHistory();
    } catch {
      setError("feedback.error.ratingDuplicate");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Button title={t("common.back")} variant="ghost" onPress={() => router.back()} />
          <AppText variant="display" tKey="feedback.title" />
          <AppText color="textSecondary" tKey="feedback.subtitle" />
        </View>

        <View style={styles.kinds}>
          {kinds.map((value) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ selected: kind === value }}
              onPress={() => {
                setKind(value);
                setError(null);
                setSuccess(false);
              }}
              style={[styles.kind, kind === value && styles.kindActive, { backgroundColor: kind === value ? colors.sageSoft : colors.surface, borderColor: kind === value ? colors.primary : colors.border }]}
            >
              <AppText variant="bodyStrong" color={kind === value ? "forest" : "textSecondary"}>
                {t(`feedback.${value}` as StringKey)}
              </AppText>
            </Pressable>
          ))}
        </View>

        {kind === "feature" || kind === "bug" ? (
          <Input label={t("feedback.titleField")} value={title} onChangeText={setTitle} maxLength={140} />
        ) : null}

        {kind === "rating" ? (
          <View style={styles.ratingBlock}>
            <AppText variant="bodyStrong" tKey="feedback.ratingPrompt" />
            <View style={styles.ratingChoices}>
              {[1, 2, 3, 4, 5].map((value) => (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityLabel={String(value)}
                  accessibilityState={{ selected: rating === value }}
                  onPress={() => setRating(value)}
                  style={[styles.ratingChoice, rating === value && styles.kindActive, { backgroundColor: rating === value ? colors.sageSoft : colors.surface, borderColor: rating === value ? colors.primary : colors.border }]}
                >
                  <AppText variant="heading" color={rating === value ? "forest" : "textSecondary"}>{value}</AppText>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <Input
          label={t(kind === "rating" ? "feedback.commentOptional" : "feedback.messageField")}
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={kind === "rating" ? 2000 : 4000}
          placeholder={t("feedback.messagePlaceholder")}
          textAlignVertical="top"
          style={styles.message}
        />
        {kind !== "rating" ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: anonymous }}
            onPress={() => setAnonymous((value) => !value)}
            style={[styles.anonymousToggle, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            <AppText variant="bodyStrong" color={anonymous ? "forest" : "textSecondary"}>
              {t("feedback.anonymousToggle")}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {t(anonymous ? "feedback.anonymousEnabled" : "feedback.anonymousDisabled")}
            </AppText>
          </Pressable>
        ) : null}
        <AppText variant="caption" color="textSecondary" tKey={
          anonymous && kind !== "rating" ? "feedback.anonymousPrivacyNote" : "feedback.privacyNote"
        } />
        {error ? <AppText color="danger" accessibilityLiveRegion="polite">{t(error)}</AppText> : null}
        {success ? <AppText color="forest" accessibilityLiveRegion="polite" tKey="feedback.success" /> : null}
        {(!userId && (kind === "rating" || !anonymous)) ? (
          <AppText color="danger" tKey="feedback.signInRequired" />
        ) : null}
        <Button title={t("feedback.submit")} loading={busy}
          disabled={(!userId && (kind === "rating" || !anonymous)) || busy}
          onPress={() => void submit()} />

        <View style={styles.history}>
          <AppText variant="heading" tKey="feedback.mySubmissions" />
          {!userId ? (
            <AppText color="textSecondary" tKey="feedback.anonymousHistoryNote" />
          ) : history.isPending ? (
            <AppText color="textSecondary" tKey="common.loading" />
          ) : history.isError ? (
            <View>
              <AppText color="danger" tKey="feedback.historyError" />
              <Button title={t("feedback.historyRetry")} variant="secondary" onPress={() => void history.refetch()} disabled={history.isFetching} />
            </View>
          ) : history.data?.length ? (
            history.data.map((item) => (
              <View key={item.id} style={[styles.historyItem, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                <AppText variant="caption" color="textSecondary">
                  {t(`feedback.history.${item.kind}` as StringKey)} · {new Date(item.createdAt).toLocaleDateString()}
                </AppText>
                <AppText>{item.title}</AppText>
                {item.status ? (
                  <AppText variant="caption" color="forest">
                    {t(`feedback.status.${item.status}` as StringKey)}
                  </AppText>
                ) : null}
              </View>
            ))
          ) : (
            <AppText color="textSecondary" tKey="feedback.historyEmpty" />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: theme.spacing.s, paddingBottom: theme.spacing.xxl },
  header: { gap: theme.spacing.s, marginTop: theme.spacing.l },
  kinds: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.s, marginVertical: theme.spacing.s },
  kind: { minHeight: theme.touchTarget.standard, justifyContent: "center", paddingHorizontal: theme.spacing.m, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  kindActive: { borderColor: theme.colors.forest, backgroundColor: theme.colors.sageSoft },
  ratingBlock: { gap: theme.spacing.s },
  ratingChoices: { flexDirection: "row", gap: theme.spacing.s },
  ratingChoice: { width: 48, height: 48, borderRadius: theme.radius.m, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, alignItems: "center", justifyContent: "center" },
  message: { minHeight: 140, paddingTop: theme.spacing.m },
  history: { gap: theme.spacing.s, marginTop: theme.spacing.l },
  anonymousToggle: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.m,
    padding: theme.spacing.m,
    gap: theme.spacing.xs,
  },
  historyItem: { gap: theme.spacing.xs, padding: theme.spacing.m, borderRadius: theme.radius.m, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
});
