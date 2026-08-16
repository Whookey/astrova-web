"use client";

import { useCallback, useRef, useState } from "react";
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

async function compressForPost(file: File): Promise<File> {
  return new Promise((resolve) => {
    const img = new window.Image();
    const blobUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(blobUrl);
      const MAX = 1600;
      const ratio = Math.min(1, MAX / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(file); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) { resolve(file); return; }
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.86,
      );
    };
    img.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(file); };
    img.src = blobUrl;
  });
}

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
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const ACCEPTED = ["image/png", "image/jpeg", "image/webp"];

  function pickImage(file: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!file) {
      setSelectedImage(null);
      setPreviewUrl(null);
      return;
    }
    if (!ACCEPTED.includes(file.type)) {
      setError("Sadece PNG, JPEG veya WebP formatı destekleniyor.");
      return;
    }
    setSelectedImage(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError(null);
  }

  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files[0] ?? null;
    pickImage(file);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewUrl]);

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
        const compressed = await compressForPost(selectedImage);
        formData.set("image", compressed);
      }
      if (roomSign) formData.set("roomSign", roomSign);
      if (promptTitle) formData.set("promptTitle", promptTitle);

      const response = await fetch("/api/posts", { method: "POST", body: formData });

      const payload = (await response.json()) as {
        success?: boolean;
        data?: { post?: AstroPost; warning?: string | null } | null;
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
      pickImage(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onPostCreated?.(post);
      setMessage(warning ?? (roomSign ? "Paylaşım odada yayında." : "Paylaşım yayında."));
      pushToast({ type: warning ? "info" : "success", message: warning ?? "Paylaşımın yayınlandı." });

      if (roomSign) {
        // Posting inside a room used to bounce the user back to the home feed,
        // away from the conversation they just joined. The optimistic insert
        // from onPostCreated already shows the post; just resync the server data.
        router.refresh();
      } else {
        startNavigationFeedback("Akış açılıyor...");
        router.push("/?status=post-created");
        router.refresh();
      }
    } catch (submitError) {
      pushToast({ type: "error", message: "Paylaşım yapılamadı. Metnin korundu, tekrar deneyebilirsin." });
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

        {/* Drag-and-drop + textarea area */}
        <div
          className={`composer-drop-zone${dragOver ? " composer-drop-zone--active" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          <div className="field">
            <label htmlFor="post-content">
              {promptTitle ?? (roomSign ? "Odaya yaz" : "Bir şey yaz")}
            </label>
            <textarea
              id="post-content"
              name="post-content"
              value={content}
              maxLength={500}
              placeholder={
                dragOver
                  ? "Görseli bırak..."
                  : roomSign
                  ? "Bu odada ne konuşulsun?"
                  : "Aklından geçen bir şeyi yaz..."
              }
              onChange={(event) => setContent(event.target.value)}
            />
          </div>

          {dragOver ? (
            <div className="composer-drop-hint" aria-hidden="true">
              Görseli buraya bırak
            </div>
          ) : null}
        </div>

        {/* Image preview */}
        {previewUrl ? (
          <div className="composer-preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Seçilen görsel önizlemesi" className="composer-preview__img" />
            <button
              className="composer-preview__remove"
              type="button"
              aria-label="Görseli kaldır"
              onClick={() => pickImage(null)}
            >
              ✕
            </button>
          </div>
        ) : null}

        <div className="composer-toolbar">
          <label className="button--muted composer-upload" htmlFor="post-image">
            {selectedImage ? "✓ Görsel eklendi" : "📎 Görsel ekle"}
          </label>
          <input
            ref={fileInputRef}
            id="post-image"
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              pickImage(event.target.files?.[0] ?? null);
            }}
          />
          <span className={`tiny-copy${trimmedLength > 480 ? " composer-char--warn" : ""}`}>
            {trimmedLength}/500
          </span>
        </div>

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
