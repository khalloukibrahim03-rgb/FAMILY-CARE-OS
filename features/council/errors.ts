// Server error → i18n key mapping for the Family Council (posts, media,
// comments). Never leak raw messages to the UI.
import type { StringKey } from "@/shared/i18n";

export function mapCouncilError(error: unknown): StringKey {
  const message = (error as { message?: string } | null)?.message ?? "";
  if (/family_posts_content_check/i.test(message)) return "council.error.contentTooLong";
  if (/post_comments_content_check/i.test(message)) return "council.error.commentTooLong";
  if (
    /mime|allowed|unsupported|too large|payload|file size/i.test(message)
  ) {
    return "council.error.media";
  }
  return "common.error";
}
