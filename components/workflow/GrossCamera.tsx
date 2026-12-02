"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Photo = { id: string; url: string };

export function GrossCamera({ caseId, canCapture = true }: { caseId: string; canCapture?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const saveRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<Photo | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<Photo | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let ignore = false;
    fetch(`/api/foundation?view=photos&caseId=${encodeURIComponent(caseId)}`, { signal: AbortSignal.timeout(20_000) })
      .then((response) => response.json())
      .then((body) => {
        if (ignore || !Array.isArray(body.data)) return;
        setPhotos(body.data.filter((row: Photo) => row?.url).map((row: Photo) => ({ id: String(row.id), url: String(row.url) })));
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, [caseId]);

  useEffect(() => {
    if (!open || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    void videoRef.current.play();
  }, [open]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!open && !viewing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (viewing) setViewing(null);
      else stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, viewing]);

  const stop = () => {
    saveRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setBusy(false);
    setMessage("");
    setOpen(false);
  };

  const openCamera = async () => {
    setMessage("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("This browser cannot open the camera. Choose a photo instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      streamRef.current = stream;
      setOpen(true);
    } catch {
      setMessage("The camera stayed closed. Choose a photo instead.");
    }
  };

  const save = async (file: File): Promise<boolean> => {
    const mine = saveRef.current;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20_000);
    abortRef.current = controller;
    setBusy(true);
    setMessage("Saving the photograph…");
    try {
      const uploadOptions = { contentType: file.type || "image/jpeg", signal: controller.signal };
      const upload = await supabase.storage.from("case-files").upload(
        `${caseId}/${Date.now()}.jpg`,
        file,
        uploadOptions as { contentType: string },
      );
      if (saveRef.current !== mine) return false;
      if (!upload.data?.path) {
        setMessage(upload.error?.message || "The photo was not saved.");
        return false;
      }
      const response = await fetch("/api/foundation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "attachPhoto", caseId, path: upload.data.path }),
        signal: controller.signal,
      });
      const body = await response.json().catch(() => null);
      if (saveRef.current !== mine) return false;
      if (!response.ok || !body?.url) {
        setMessage(body?.error || "The photo was not added to the case.");
        return false;
      }
      const photo = { id: String(body.id ?? upload.data.path), url: String(body.url) };
      setPhotos((current) => [...current, photo]);
      setMessage("");
      return true;
    } catch {
      if (saveRef.current === mine) setMessage("The photo was not saved. Try again.");
      return false;
    } finally {
      window.clearTimeout(timer);
      if (abortRef.current === controller) abortRef.current = null;
      if (saveRef.current === mine) setBusy(false);
    }
  };

  const remove = async (photo: Photo) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/foundation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "removePhoto", caseId, id: photo.id }),
        signal: AbortSignal.timeout(20_000),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(body?.error || "The photograph was not removed.");
        return;
      }
      setPhotos((current) => current.filter((item) => item.id !== photo.id));
      setViewing((current) => (current?.id === photo.id ? null : current));
      setPending(null);
    } catch {
      setMessage("The photograph was not removed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const shoot = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setMessage("The camera is not ready yet.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) return;
    const saved = await save(new File([blob], "gross.jpg", { type: "image/jpeg" }));
    if (saved) stop();
  };

  const overlay = (node: React.ReactNode) => (mounted ? createPortal(node, document.body) : null);

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {canCapture && (
          <>
            <button
              type="button"
              onClick={() => void openCamera()}
              disabled={busy}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-zinc-600 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 hover:bg-zinc-800 disabled:opacity-50"
            >
              <Camera className="size-4" />
              Take photo
            </button>
            <label className="inline-flex h-10 cursor-pointer items-center rounded-full px-3 text-sm text-zinc-400 hover:text-zinc-100">
              Choose a photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void save(file);
                }}
              />
            </label>
          </>
        )}
        {!canCapture && photos.length === 0 && (
          <p className="text-sm text-zinc-500">No gross photograph yet.</p>
        )}
      </div>
      {message && !open && <p className="text-sm text-amber-200">{message}</p>}
      {photos.length > 0 && (
        <div className="flex gap-2 overflow-x-auto">
          {photos.map((photo, index) => (
            <div key={photo.id} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setViewing(photo)}
                className="rounded-lg border border-zinc-600 p-0.5 hover:border-zinc-300"
                aria-label={`Open photograph ${index + 1}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="" className="h-16 w-16 rounded-md object-cover" />
              </button>
              {canCapture && (
                <button
                  type="button"
                  onClick={() => setPending(photo)}
                  aria-label={`Remove photograph ${index + 1}`}
                  className="absolute -right-1 -top-1 flex size-6 items-center justify-center rounded-full bg-zinc-950 text-zinc-100 ring-1 ring-zinc-500 hover:bg-red-900"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {pending && !viewing && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-200">
          <span>Remove this photograph?</span>
          <button
            type="button"
            onClick={() => void remove(pending)}
            disabled={busy}
            className="rounded-full bg-red-900 px-3 py-1 font-medium text-white hover:bg-red-800 disabled:opacity-50"
          >
            Remove
          </button>
          <button
            type="button"
            onClick={() => setPending(null)}
            disabled={busy}
            className="rounded-full px-3 py-1 text-zinc-300 hover:text-white"
          >
            Keep
          </button>
        </div>
      )}
      {open && overlay(
        <div className="fixed inset-0 z-[220] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Camera">
          <div className="flex shrink-0 items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <p className="text-sm font-medium text-white">Camera</p>
            <button type="button" onClick={stop} className="rounded-full p-2 text-white hover:bg-white/10" aria-label="Close camera">
              <X className="size-6" />
            </button>
          </div>
          <video ref={videoRef} autoPlay muted playsInline className="min-h-0 w-full flex-1 bg-black object-contain" />
          <div className="flex shrink-0 flex-col items-center gap-2 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            {message && <p className="text-center text-sm text-amber-200">{message}</p>}
            <button
              type="button"
              onClick={() => void shoot()}
              disabled={busy}
              aria-label={busy ? "Saving the photograph" : "Take photo"}
              className="size-20 rounded-full border-4 border-white bg-white shadow-lg hover:bg-white/90 disabled:bg-zinc-400"
            >
              <span className="sr-only">{busy ? "Saving the photograph" : "Take photo"}</span>
            </button>
          </div>
        </div>
      )}
      {viewing && overlay(
        <div className="fixed inset-0 z-[230] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Photograph">
          <div className="flex shrink-0 justify-end px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <button type="button" onClick={() => setViewing(null)} className="rounded-full p-2 text-white hover:bg-white/10" aria-label="Close photograph">
              <X className="size-6" />
            </button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={viewing.url} alt="Gross photograph for this case" className="min-h-0 w-full flex-1 object-contain" />
          {canCapture && (
            <div className="flex shrink-0 flex-wrap items-center justify-center gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 text-sm text-zinc-100">
              {pending?.id === viewing.id ? (
                <>
                  <span>Remove this photograph?</span>
                  <button
                    type="button"
                    onClick={() => void remove(viewing)}
                    disabled={busy}
                    className="rounded-full bg-red-800 px-4 py-2 font-medium hover:bg-red-700 disabled:opacity-50"
                  >
                    Remove
                  </button>
                  <button type="button" onClick={() => setPending(null)} disabled={busy} className="rounded-full px-4 py-2 text-zinc-300 hover:text-white">
                    Keep
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setPending(viewing)}
                  className="rounded-full bg-white/10 px-4 py-2 font-medium hover:bg-white/20"
                >
                  Remove photograph
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
