"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AstroPost, AstroProfile, ZodiacSign } from "@/lib/domain/astrova";
import { startNavigationFeedback } from "@/lib/navigation-feedback";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast-provider";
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
  const { pushToast } = useToast();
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
        description="Toplulukta yazmak için hesabınla devam et."
      />
    );
  }

  const trimmedLength = content.trim().length;
  const canSubmit = !busy && trimmedLength <= 500 && (trimmedLength > 0 || selectedImage !== null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (trimmedLength === 0 && !selectedImage) {
      setError("Bir şey yazmadan paylaşamazsın.");
      setMessage(null);
      return;
    }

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
        success?: boolean;
        data?: {
          post?: AstroPost;
          warning?: string | null;
        } | null;
        error?: { message?: string } | string;
        post?: AstroPost;
        warning?: string | null;
      };

      const post = payload.data?.post ?? payload.post;
      const warning = payload.data?.warning ?? payload.warning ?? null;
      const messageFromApi =
        typeof payload.error === "string" ? payload.error : payload.error?.message;

      if (!response.ok || !post) {
        throw new Error(messageFromApi ?? "Paylaşım yapılamadı. Metnin duruyor, tekrar deneyebilirsin.");
      }

      setContent("");
      setSelectedImage(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      onPostCreated?.(post);
      setMessage(warning ?? (roomSign ? "Paylaşım odada yayında." : "Paylaşım yayında."));
      pushToast({
        type: warning ? "info" : "success",
        message: warning ?? "Paylaşımın yayınlandı.",
      });
      startNavigationFeedback("Akış açılıyor...");
      router.push("/?status=post-created");
      router.refresh();
    } catch (submitError) {
      pushToast({
        type: "error",
        message: "Paylaşım yapılamadı. Metnin korundu, tekrar deneyebilirsin.",
      });
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Paylaşım yapılamadı. Metnin duruyor, tekrar deneyebilirsin.",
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
            {promptTitle ?? (roomSign ? "Odaya yaz" : "Bir şey yaz")}
          </label>
          <textarea
            id="post-content"
            name="post-content"
            value={content}
            maxLength={500}
            placeholder={roomSign ? "Bu odada ne konuşulsun?" : "Aklından geçen bir şeyi yaz..."}
            onChange={(event) => setContent(event.target.value)}
          />
        </div>
        <div className="composer-toolbar">
          <label className="button--muted composer-upload" htmlFor="post-image">
            {selectedImage ? "Görsel eklendi" : "Görsel ekle"}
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
        {selectedImage ? <p className="field-hint">Görsel hazır: {selectedImage.name}</p> : null}
        {error ? <p className="message--error" role="alert">{error}</p> : null}
        {message ? <p className="message--success" role="status">{message}</p> : null}
        <div className="button-row">
          <button className="button" type="submit" disabled={!canSubmit}>
            {busy ? "Gönderiliyor..." : "Paylaş"}
          </button>
        </div>
      </form>
    </Card>
  );
}
