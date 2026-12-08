import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { VideoView, useVideoPlayer } from "expo-video";
import { StyleSheet, View } from "react-native";

import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { AppText } from "@/shared/ui/Text";
import { formatDuration } from "@/shared/utils/time";

export function MemoryVideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return (
    <VideoView
      player={player}
      style={styles.video}
      contentFit="contain"
      nativeControls
    />
  );
}

export function MemoryAudioPreview({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  function togglePlayback() {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.duration > 0 && status.currentTime >= status.duration) {
      void player.seekTo(0);
    }
    player.play();
  }

  return (
    <View style={styles.audio}>
      <Button
        title={t(status.playing ? "memories.pauseAudio" : "memories.playAudio")}
        variant="secondary"
        size="md"
        onPress={togglePlayback}
        disabled={!status.isLoaded}
      />
      <AppText variant="caption" color="textSecondary">
        {formatDuration(status.currentTime)} / {formatDuration(status.duration)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  video: {
    width: "100%",
    height: 220,
    borderRadius: theme.radius.m,
    backgroundColor: theme.colors.surfaceMuted,
  },
  audio: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.s,
    backgroundColor: theme.colors.sageSoft,
    borderRadius: theme.radius.m,
    padding: theme.spacing.s,
  },
});
