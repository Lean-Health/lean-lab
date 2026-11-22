"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Photo = { id: string; url: string };

export function GrossCamera({ caseId }: { caseId: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let ignore = false;
    fetch(`/api/foundation?view=photos&caseId=${encodeURIComponent(caseId)}`)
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

  const stop = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setOpen(false);
  };

  const openCamera = async () => {
    setMessage("Opening the camera...");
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
      setMessage("");
      setOpen(true);
    } catch {
      setMessage("The camera stayed closed. Choose a photo instead.");
    }
  };

  const save = async (file: File) => {
    setBusy(true);
    setMessage("");
    try {
      const upload = await supabase.storage.from("case-files").upload(`${caseId}/${Date.now()}.jpg`, file, {
        contentType: file.type || "image/jpeg",
      });
      if (!upload.data?.path) {
        setMessage(upload.error?.message || "The photo was not saved.");
        return;
      }
      const response = await fetch("/api/foundation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "attachPhoto", caseId, path: upload.data.path }),
      });
      const body = await response.json();
      if (!response.ok || !body.url) {
        setMessage(body.error || "The photo was not added to the case.");
        return;
      }
      setPhotos((current) => [...current, { id: String(body.id ?? upload.data?.path), url: String(body.url) }]);
    } finally {
      setBusy(false);
    }
  };

  const shoot = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) return;
    await save(new File([blob], "gross.jpg", { type: "image/jpeg" }));
    stop();
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void openCamera()}
          disabled={busy}
          className="inline-flex h-9 items-center gap-2 rounded-full border border-zinc-600 bg-zinc-900 px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-800 disabled:opacity-50"
        >
          <Camera className="size-4" />
          Take photo
        </button>
        <label className="inline-flex h-9 cursor-pointer items-center rounded-full px-3 text-xs text-zinc-400 hover:text-zinc-100">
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
      </div>
      {message && <p className="text-xs text-amber-200">{message}</p>}
      {photos.length > 0 && (
        <div className="flex gap-2 overflow-x-auto">
          {photos.map((photo) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={photo.id} src={photo.url} alt="Gross photograph for this case" className="h-16 w-16 shrink-0 rounded-lg border border-zinc-700 object-cover" />
          ))}
        </div>
      )}
      {open && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/80 p-4">
          <div className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-950">
            <div className="flex items-center justify-between px-4 py-3">
              <p className="text-sm font-medium text-zinc-100">Camera</p>
              <button type="button" onClick={stop} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100" aria-label="Close camera">
                <X className="size-5" />
              </button>
            </div>
            <video ref={videoRef} autoPlay muted playsInline className="aspect-[4/3] w-full bg-black object-cover" />
            <div className="flex justify-center px-4 py-4">
              <button
                type="button"
                onClick={() => void shoot()}
                disabled={busy}
                className="h-11 rounded-full bg-blue-600 px-6 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {busy ? "Saving..." : "Use this photo"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
