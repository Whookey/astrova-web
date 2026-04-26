"use client";

import { useState } from "react";
import type { AstroFeedPage, AstroPost, AstroProfile, ZodiacSign } from "@/lib/domain/astrova";
import { CreatePostForm } from "./create-post-form";
import { FeedTimeline } from "./feed-timeline";

export function CommunityFeedShell({
  currentProfile,
  initialPage,
  roomSign = null,
  promptTitle = null,
  showComposer = true,
}: Readonly<{
  currentProfile: AstroProfile | null;
  initialPage: AstroFeedPage;
  roomSign?: ZodiacSign | null;
  promptTitle?: string | null;
  showComposer?: boolean;
}>) {
  const [timelinePage, setTimelinePage] = useState<AstroFeedPage>(initialPage);
  const [timelineVersion, setTimelineVersion] = useState(0);

  function handlePostCreated(post: AstroPost) {
    setTimelinePage((current) => {
      const exists = current.posts.some((item) => item.id === post.id);
      if (exists) {
        return current;
      }

      return {
        ...current,
        posts: [post, ...current.posts],
        nextOffset: current.nextOffset + 1,
      };
    });
    setTimelineVersion((current) => current + 1);
  }

  return (
    <div className="page-stack">
      {showComposer && currentProfile ? (
        <CreatePostForm
          currentProfile={currentProfile}
          roomSign={roomSign}
          promptTitle={promptTitle}
          onPostCreated={handlePostCreated}
        />
      ) : null}
      <FeedTimeline
        key={`${timelineVersion}-${timelinePage.posts[0]?.id ?? "empty"}`}
        initialPage={timelinePage}
        isAuthenticated={Boolean(currentProfile)}
        roomSign={roomSign}
      />
    </div>
  );
}
