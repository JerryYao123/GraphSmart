"use client";
import { useEffect, useRef, useState } from "react";

/** Phones open their own camera app from a file input. Laptops and Chromebooks ignore that, so they get this instead. */
export const phoneCamera = () => /Android|iPhone|iPad|iPod/.test(navigator.userAgent);

export default function Camera({ onPhoto, onClose }: { onPhoto: (photo: File) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let stream: MediaStream | undefined, closed = false;
    dialog.current!.showModal();
    (async () => {
      try {
        const opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (closed) return opened.getTracks().forEach((t) => t.stop());
        stream = opened;
        video.current!.srcObject = stream;
      } catch (e) {
        if (!closed) setProblem((e as Error).name === "NotAllowedError"
          ? "The camera is blocked. Allow it for this site in your browser, or choose a picture instead."
          : "No camera could be opened. Choose a picture instead.");
      }
    })();
    return () => { closed = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  function snap() {
    const canvas = document.createElement("canvas");
    canvas.width = video.current!.videoWidth;
    canvas.height = video.current!.videoHeight;
    canvas.getContext("2d")!.drawImage(video.current!, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) onPhoto(new File([blob], "photo.jpg", { type: blob.type }));
      dialog.current?.close();
    }, "image/jpeg", 0.95);
  }

  return (
    <dialog ref={dialog} aria-label="Take a photo" onClose={onClose} className="card m-auto w-[min(44rem,calc(100vw-2rem))] p-4 text-ink backdrop:bg-black/50">
      {problem ? <p role="alert" className="p-4 text-center">{problem}</p>
        : <video ref={video} autoPlay playsInline muted onLoadedMetadata={() => setReady(true)} className="aspect-video w-full rounded-lg bg-black object-contain" />}
      <div className="mt-4 flex items-center justify-between gap-3">
        <button type="button" className="px-4 py-2" onClick={() => dialog.current!.close()}>Cancel</button>
        {!problem && <button type="button" className="primary px-6 py-2 disabled:opacity-40" disabled={!ready} onClick={snap}>Take photo</button>}
      </div>
    </dialog>
  );
}
