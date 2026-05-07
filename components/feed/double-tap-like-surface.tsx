"use client";

import { useRef } from "react";

export function DoubleTapLikeSurface({
  postId,
  className,
  children,
}: {
  postId: string;
  className?: string;
  children: React.ReactNode;
}) {
  const lastTapRef = useRef(0);

  function emitLikeIntent() {
    window.dispatchEvent(new CustomEvent("post:like-intent", { detail: { postId } }));
  }

  function handleTouchEnd() {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      emitLikeIntent();
    }
    lastTapRef.current = now;
  }

  return (
    <div className={className} onDoubleClick={emitLikeIntent} onTouchEnd={handleTouchEnd}>
      {children}
    </div>
  );
}
