import { NextRequest } from "next/server";
import ytdl from "ytdl-core";
import ffmpegPath from "ffmpeg-static";
import { PassThrough, Readable, pipeline } from "stream";
import { spawn } from "child_process";
import { promisify } from "util";

const pipelineAsync = promisify(pipeline);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DownloadFormat = "mp3" | "mp4";

interface DownloadRequestBody {
  url?: string;
  format?: DownloadFormat;
}

const SUPPORTED_FORMATS: DownloadFormat[] = ["mp3", "mp4"];

const sanitizeFilename = (value: string) => {
  const fallback = "youtube-media";
  const cleaned = value
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length ? cleaned : fallback;
};

const nodeToWebStream = (stream: NodeJS.ReadableStream) => {
  return Readable.toWeb(stream as unknown as Readable) as ReadableStream<Uint8Array>;
};

const buildFfmpegProcess = () => {
  if (!ffmpegPath) {
    throw new Error("FFmpeg binary is not available in the current runtime.");
  }

  return spawn(ffmpegPath, [
    "-loglevel",
    "error",
    "-i",
    "pipe:0",
    "-f",
    "mp3",
    "-vn",
    "-acodec",
    "libmp3lame",
    "-ab",
    "192k",
    "pipe:1",
  ]);
};

export async function POST(req: NextRequest) {
  try {
    const { url, format }: DownloadRequestBody = await req.json();

    if (!url || !ytdl.validateURL(url)) {
      return new Response(
        JSON.stringify({ error: "Please provide a valid YouTube URL." }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (!format || !SUPPORTED_FORMATS.includes(format)) {
      return new Response(
        JSON.stringify({ error: "Unsupported format requested." }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const info = await ytdl.getInfo(url);
    const title = sanitizeFilename(info.videoDetails.title);

    const baseYtdlOptions =
      format === "mp4"
        ? {
            filter: "audioandvideo" as const,
            quality: "highestvideo" as const,
          }
        : {
            filter: "audioonly" as const,
            quality: "highestaudio" as const,
          };

    const youtubeStream = ytdl(url, {
      highWaterMark: 1 << 25,
      ...baseYtdlOptions,
    });

    const downloadStream = new PassThrough();
    let contentType = "application/octet-stream";
    let extension = format;

    if (format === "mp4") {
      contentType = "video/mp4";
      void pipelineAsync(youtubeStream, downloadStream).catch((streamError) => {
        downloadStream.destroy(streamError);
      });
    } else {
      const ffmpeg = buildFfmpegProcess();
      contentType = "audio/mpeg";
      extension = "mp3";

      void pipelineAsync(youtubeStream, ffmpeg.stdin).catch((streamError) => {
        ffmpeg.stdin.destroy(streamError);
      });

      void pipelineAsync(ffmpeg.stdout, downloadStream).catch((streamError) => {
        downloadStream.destroy(streamError);
      });

      ffmpeg.on("error", (processError) => {
        downloadStream.destroy(processError);
      });

      ffmpeg.stderr?.on("data", (data) => {
        console.error("FFmpeg error:", data.toString());
      });
    }

    const headers = new Headers({
      "Content-Type": contentType,
      "Cache-Control": "no-cache",
      "Content-Disposition": `attachment; filename="${title}.${extension}"`,
    });

    return new Response(nodeToWebStream(downloadStream), {
      status: 200,
      headers,
    });
  } catch (error) {
    console.error("Download API error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to process download request." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
}
