"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AstroPost, AstroProfile, ZodiacSign } from "@/lib/domain/astrova";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PostAvatar } from "./post-avatar";

type CreatePostFormProps = {
  currentProfile: AstroProfile | null;
  onPostCreated?: (post: AstroPost) => void;
  roomSign?: ZodiacSign | null;
  promptTitle?: string | null;
};

export function CreatePostForm({
  currentProfile,
  onPostCreated,
  roomSign = null,
  promptTitle = null,
}: Readonly<CreatePostFormProps>) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [content, setContent] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!currentProfile) {
    return (
      <EmptyState
        icon="AUTH"
        title="Paylaşım yapmak için giriş yap."
        description="Gönderi paylaşmak için Astrova hesabınla oturum açman gerekir."
      />
    );
  }

  const trimmedLength = content.trim().length;
  const canSubmit =
    !busy &&
    trimmedLength <= 500 &&
    (trimmedLength >= 8 || selectedImage !== null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.set("content", content);
      if (selectedImage) {
        formData.set("image", selectedImage);
      }
      if (roomSign) {
        formData.set("roomSign", roomSign);
      }
      if (promptTitle) {
        formData.set("promptTitle", promptTitle);
      }

      const response = await fetch("/api/posts", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        error?: string;
        post?: AstroPost;
      };

      if (!response.ok || !payload.post) {
        throw new Error(payload.error ?? "Gönderi paylaşılamadı.");
      }

      setContent("");
      setSelectedImage(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      onPostCreated?.(payload.post);
      setMessage(roomSign ? "Paylaşımın odada yayınlandı." : "Gönderin toplulukta paylaşıldı.");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Gönderi paylaşılamadı.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="composer-card" id="create-post">
      <form className="composer-form" onSubmit={handleSubmit}>
        <div className="author-row">
          <PostAvatar profile={currentProfile} />
          <div className="author-copy">
            <strong className="author-name">{currentProfile.display_name}</strong>
            <span className="author-handle">@{currentProfile.username}</span>
          </div>
        </div>
        <div className="field">
          <label htmlFor="post-content">
            {promptTitle ?? (roomSign ? "Odanla bir şey paylaş" : "Toplulukla bir şey paylaş")}
          </label>
          <textarea
            id="post-content"
            name="post-content"
            value={content}
            maxLength={500}
            placeholder={
              roomSign
                ? "Bugün bu burç enerjisinde ne hissediyorsun?"
                : "Bugün burcun ne söylüyor?"
            }
            onChange={(event) => setContent(event.target.value)}
          />
        </div>
        <div className="composer-toolbar">
          <label className="button--muted composer-upload" htmlFor="post-image">
            {selectedImage ? "Görsel seçildi" : "Görsel ekle"}
          </label>
          <input
            ref={fileInputRef}
            id="post-image"
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setSelectedImage(file);
            }}
          />
          <span className="tiny-copy">{trimmedLength}/500</span>
        </div>
        {selectedImage ? (
          <p className="field-hint">Yüklemeye hazır: {selectedImage.name}</p>
        ) : null}
        {error ? <p className="message--error" role="alert">{error}</p> : null}
        {message ? <p className="message--success" role="status">{message}</p> : null}
        <div className="button-row">
          <button className="button" type="submit" disabled={!canSubmit}>
            {busy ? "Paylaşılıyor..." : "Paylaş"}
          </button>
          <button
            className="button--muted"
            type="button"
            disabled={busy || (!content && !selectedImage)}
            onClick={() => {
              setContent("");
              setSelectedImage(null);
              setError(null);
              setMessage(null);
              if (fileInputRef.current) {
                fileInputRef.current.value = "";
              }
            }}
          >
            Temizle
          </button>
        </div>
      </form>
    </Card>
  );
}
