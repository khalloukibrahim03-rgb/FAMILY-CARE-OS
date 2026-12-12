// Family Council (§5): the family's private feed — photos, videos, voice
// notes, text, reactions and comments. Visibility is enforced server-side
// (RLS + app.can_view_post()); a post here is never public.
import { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useAudioPlayer } from "expo-audio";
import { useVideoPlayer, VideoView } from "expo-video";

import { useSession } from "@/features/auth/hooks";
import {
  addComment,
  deletePost,
  toggleReaction,
  type FeedMedia,
  type FeedPost,
} from "@/features/council/api";
import { mapCouncilError } from "@/features/council/errors";
import {
  useComments,
  useFeed,
  useInvalidateCouncil,
  useSignedUrls,
} from "@/features/council/hooks";
import {
  commentSchema,
  REACTIONS,
  type ReactionKind,
} from "@/features/council/schemas";
import { useMyFamily } from "@/features/family/hooks";
import { t, type StringKey } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { Skeleton } from "@/shared/ui/Skeleton";
import { AppText } from "@/shared/ui/Text";
import { formatDuration, relativeTime } from "@/shared/utils/time";

export default function CouncilScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { family } = useMyFamily();
  const { session } = useSession();
  const familyId = family?.family.id;
  const feed = useFeed(familyId);
  const posts = feed.data ? feed.data.pages.flat() : [];
  const isAdmin = family?.role === "owner" || family?.role === "admin";

  return (
    <Screen>
      <FlatList
        style={styles.flex}
        data={posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching}
            onRefresh={() => void feed.refetch()}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="display" tKey="council.title" />
            <AppText variant="body" color="textSecondary" tKey="council.subtitle" />
            <Button
              title={t("council.share")}
              onPress={() => router.push("/council/new-post")}
            />
          </View>
        }
        ListEmptyComponent={
          feed.isPending ? (
            <Skeleton height={120} radius={theme.radius.l} />
          ) : feed.isError ? (
            <View style={[styles.empty, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText variant="body" color="danger" tKey="council.loadError" />
              <Button title={t("council.retry")} variant="secondary" onPress={() => void feed.refetch()} />
            </View>
          ) : (
            <View style={[styles.empty, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText variant="body" color="textSecondary" tKey="council.empty" />
            </View>
          )
        }
        ListFooterComponent={
          feed.hasNextPage ? (
            <Button
              title={t("council.loadMore")}
              variant="ghost"
              loading={feed.isFetchingNextPage}
              onPress={() => void feed.fetchNextPage()}
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            familyId={familyId ?? ""}
            myUserId={session?.user.id ?? ""}
            isAdmin={isAdmin}
          />
        )}
      />
    </Screen>
  );
}

function PostCard({
  post,
  familyId,
  myUserId,
  isAdmin,
}: {
  post: FeedPost;
  familyId: string;
  myUserId: string;
  isAdmin: boolean;
}) {
  const { colors } = useAppTheme();
  const invalidateCouncil = useInvalidateCouncil();
  const [error, setError] = useState<string | null>(null);
  const canDelete = isAdmin || post.author.userId === myUserId;

  async function react(reaction: ReactionKind) {
    setError(null);
    try {
      await toggleReaction({ postId: post.id, userId: myUserId, reaction });
      invalidateCouncil();
    } catch {
      setError(t("common.error"));
    }
  }

  function confirmDelete() {
    Alert.alert(
      t("council.deleteConfirmTitle"),
      t("council.deleteConfirmBody"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("council.deletePost"),
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await deletePost(post.id);
                invalidateCouncil();
              } catch {
                setError(t("common.error"));
              }
            })();
          },
        },
      ],
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.cardHeader}>
        <View style={styles.authorBlock}>
          <AppText variant="bodyStrong">
            {post.author.fullName || t("roles.member")}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {relativeTime(post.createdAt)}
          </AppText>
        </View>
        {canDelete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("council.deletePost")}
            hitSlop={12}
            onPress={confirmDelete}
          >
            <AppText variant="heading" color="textSecondary">
              ⋯
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {post.content ? (
        <AppText variant="body">{post.content}</AppText>
      ) : null}

      <MediaBlock media={post.media} />

      <View style={styles.reactionRow}>
        {REACTIONS.map((r) => {
          const mine = post.myReactions.includes(r);
          const count = post.reactions[r];
          return (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityLabel={t(`council.reactions.${r}`)}
              accessibilityState={{ selected: mine }}
              onPress={() => void react(r)}
              style={[styles.reactionChip, mine ? styles.reactionChipMine : null, { backgroundColor: mine ? colors.sageSoft : colors.background, borderColor: mine ? colors.primary : colors.border }]}
            >
              <AppText variant="caption" color={mine ? "forest" : "textSecondary"}>
                {t(`council.reactions.${r}`)}
                {count > 0 ? ` · ${count}` : ""}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : null}

      <CommentsBlock postId={post.id} familyId={familyId} initialCount={post.commentCount} />
    </View>
  );
}

function MediaBlock({ media }: { media: FeedMedia[] }) {
  const { colors } = useAppTheme();
  const urls = useSignedUrls(media.map((m) => m.storagePath));
  if (media.length === 0) return null;
  const images = media.filter((m) => m.mediaType === "image").slice(0, 4);
  const audios = media.filter((m) => m.mediaType === "audio");
  const videos = media.filter((m) => m.mediaType === "video");

  return (
    <View style={styles.mediaBlock}>
      {images.length > 0 ? (
        <View style={styles.imageGrid}>
          {images.map((m) => {
            const uri = urls[m.storagePath];
            return uri ? (
              <Image
                key={m.id}
                source={{ uri }}
                resizeMode="cover"
                style={[styles.image, { backgroundColor: colors.surfaceMuted }]}
              />
            ) : (
              <View key={m.id} style={[styles.image, styles.mediaPlaceholder, { backgroundColor: colors.surfaceMuted }]} />
            );
          })}
        </View>
      ) : null}
      {audios.map((m) => {
        const uri = urls[m.storagePath];
        return uri ? (
          <AudioBubble key={m.id} uri={uri} durationSeconds={m.durationSeconds} />
        ) : null;
      })}
      {videos.map((m) => {
        const uri = urls[m.storagePath];
        return uri ? <VideoBubble key={m.id} uri={uri} /> : null;
      })}
    </View>
  );
}

function AudioBubble({
  uri,
  durationSeconds,
}: {
  uri: string;
  durationSeconds: number | null;
}) {
  const { colors } = useAppTheme();
  const player = useAudioPlayer(uri);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const sub = player.addListener("playbackStatusUpdate", (status) => {
      if (status.didJustFinish) setPlaying(false);
    });
    return () => sub.remove();
  }, [player]);

  function toggle() {
    if (playing) {
      player.pause();
      setPlaying(false);
    } else {
      player.play();
      setPlaying(true);
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Voice note"
      onPress={toggle}
      style={[styles.audioBubble, { backgroundColor: colors.sageSoft }]}
    >
      <AppText variant="heading">{playing ? "⏸" : "▶"}</AppText>
      <AppText variant="body">{`🎙 ${formatDuration(durationSeconds)}`}</AppText>
    </Pressable>
  );
}

function VideoBubble({ uri }: { uri: string }) {
  const { colors } = useAppTheme();
  const player = useVideoPlayer(uri);
  return <VideoView style={[styles.video, { backgroundColor: colors.surfaceMuted }]} player={player} />;
}

function CommentsBlock({
  postId,
  familyId,
  initialCount,
}: {
  postId: string;
  familyId: string;
  initialCount: number;
}) {
  const { colors } = useAppTheme();
  const { session } = useSession();
  const invalidateCouncil = useInvalidateCouncil();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [errorKey, setErrorKey] = useState<StringKey | null>(null);
  const [loading, setLoading] = useState(false);
  const comments = useComments(open ? postId : null);

  async function send() {
    if (!session) return;
    const parsed = commentSchema.safeParse(text);
    if (!parsed.success) {
      setErrorKey((parsed.error.issues[0]?.message ?? "auth.error.required") as StringKey);
      return;
    }
    setErrorKey(null);
    setLoading(true);
    try {
      await addComment({
        postId,
        familyId,
        authorId: session.user.id,
        content: parsed.data,
      });
      setText("");
      invalidateCouncil();
    } catch (error) {
      setErrorKey(mapCouncilError(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.commentsBlock}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("council.comments")}
        hitSlop={8}
        onPress={() => setOpen((o) => !o)}
      >
        <AppText variant="caption" color="textSecondary">
          {open ? t("council.comments") : `💬 ${initialCount}`}
        </AppText>
      </Pressable>

      {open ? (
        <View style={styles.commentsOpen}>
          {comments.map((c) => (
            <View key={c.id} style={[styles.comment, { backgroundColor: colors.background }]}>
              <AppText variant="caption" color="textSecondary">
                {`${c.authorName} · ${relativeTime(c.createdAt)}`}
              </AppText>
              <AppText variant="body">{c.content}</AppText>
            </View>
          ))}
          <Input
            label={t("council.comments")}
            placeholder={t("council.commentPlaceholder")}
            value={text}
            onChangeText={setText}
            errorKey={errorKey}
            multiline
          />
          <Button
            title={t("council.send")}
            size="md"
            loading={loading}
            onPress={() => void send()}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  listContent: {
    gap: theme.spacing.m,
    paddingBottom: theme.spacing.xxl,
  },
  header: {
    gap: theme.spacing.s,
    marginTop: theme.spacing.l,
    marginBottom: theme.spacing.s,
  },
  empty: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.l,
    alignItems: "center",
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.m,
    gap: theme.spacing.s,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  authorBlock: { gap: 2 },
  mediaBlock: { gap: theme.spacing.s },
  imageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.s,
  },
  image: {
    width: 150,
    height: 150,
    borderRadius: theme.radius.m,
    backgroundColor: theme.colors.surfaceMuted,
  },
  mediaPlaceholder: { opacity: 0.5 },
  audioBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.m,
    backgroundColor: theme.colors.sageSoft,
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing.l,
    minHeight: theme.touchTarget.standard,
  },
  video: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: theme.radius.m,
    backgroundColor: theme.colors.surfaceMuted,
  },
  reactionRow: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.s },
  reactionChip: {
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.m,
    minHeight: theme.touchTarget.standard,
    justifyContent: "center",
    backgroundColor: theme.colors.background,
  },
  reactionChipMine: {
    borderColor: theme.colors.forest,
    backgroundColor: theme.colors.sageSoft,
  },
  commentsBlock: { gap: theme.spacing.s },
  commentsOpen: { gap: theme.spacing.s },
  comment: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.m,
    padding: theme.spacing.m,
    gap: 2,
  },
});
