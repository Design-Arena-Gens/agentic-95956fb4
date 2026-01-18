"use client";

import { FormEvent, useState } from "react";

type DownloadFormat = "mp3" | "mp4";

const formatOptions: { value: DownloadFormat; label: string; helper: string }[] = [
  { value: "mp3", label: "MP3 Audio", helper: "Fast audio-only download" },
  { value: "mp4", label: "MP4 Video", helper: "Highest quality with video" },
];

export default function Home() {
  const [url, setUrl] = useState("");
  const [format, setFormat] = useState<DownloadFormat>("mp3");
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!url.trim()) {
      setError("Enter a valid YouTube link first.");
      return;
    }

    try {
      setIsProcessing(true);
      const response = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, format }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error ?? "Unable to process download.");
      }

      const blob = await response.blob();
      const contentDisposition = response.headers.get("Content-Disposition");
      const fileNameMatch = contentDisposition?.match(/filename="(.+)"/);
      const suggestedFileName = fileNameMatch?.[1] ?? `youtube-media.${format}`;

      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = suggestedFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);

      setSuccessMessage(`Download started: ${suggestedFileName}`);
    } catch (submissionError) {
      if (submissionError instanceof Error) {
        setError(submissionError.message);
      } else {
        setError("Unexpected error while processing your download.");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-b from-zinc-900 via-zinc-950 to-black px-4 py-12 text-white">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <header className="space-y-3 text-center sm:text-left">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-zinc-400">
            TubeDrop
          </p>
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
            Download YouTube videos as MP3 or MP4
          </h1>
          <p className="text-base text-zinc-400 sm:text-lg">
            Paste a YouTube link, pick your format, and we&apos;ll handle the rest. Built for mobile first, powered by server-side processing.
          </p>
        </header>

        <form
          className="flex flex-col gap-6 rounded-3xl border border-zinc-800 bg-zinc-950/50 p-6 backdrop-blur"
          onSubmit={handleSubmit}
        >
          <label className="flex flex-col gap-2 text-sm font-medium text-zinc-300">
            YouTube Link
            <input
              type="url"
              required
              placeholder="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              className="w-full rounded-2xl border border-zinc-800 bg-black/50 px-4 py-3 text-base text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </label>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-zinc-300">Choose format</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {formatOptions.map(({ value, label, helper }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFormat(value)}
                  className={`flex flex-col gap-1 rounded-2xl border px-4 py-3 text-left transition ${
                    format === value
                      ? "border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/20"
                      : "border-zinc-800 bg-black/40 hover:border-zinc-600"
                  }`}
                >
                  <span className="text-base font-semibold">{label}</span>
                  <span className="text-sm text-zinc-400">{helper}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={isProcessing}
            className="inline-flex h-14 items-center justify-center rounded-2xl bg-emerald-500 px-6 text-base font-semibold text-black transition focus:outline-none focus:ring-4 focus:ring-emerald-500/40 disabled:cursor-not-allowed disabled:bg-emerald-500/50"
          >
            {isProcessing ? "Preparing download..." : `Download as ${format.toUpperCase()}`}
          </button>

          <div className="space-y-2 text-sm">
            {error && (
              <p className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-red-200">
                {error}
              </p>
            )}
            {successMessage && (
              <p className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-emerald-200">
                {successMessage}
              </p>
            )}
          </div>
        </form>

        <section className="grid gap-4 rounded-3xl border border-zinc-800 bg-zinc-950/50 p-6 backdrop-blur sm:grid-cols-3">
          <div>
            <h2 className="text-base font-semibold text-white">High fidelity</h2>
            <p className="mt-2 text-sm text-zinc-400">
              MP4 keeps the highest possible quality directly from the source stream.
            </p>
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Audio optimized</h2>
            <p className="mt-2 text-sm text-zinc-400">
              MP3 conversion runs server-side with FFmpeg for portable playback everywhere.
            </p>
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Mobile ready</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Responsive layout adapts to small screens with large tap targets and gestures.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
