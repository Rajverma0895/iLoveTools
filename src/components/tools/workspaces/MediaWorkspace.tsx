"use client";

import * as React from "react";
import { Camera, Download, Mic, Pause, Play, Square, X } from "lucide-react";
import { ToolFileDropzone } from "@/components/file-upload/ToolFileDropzone";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import {
  computeAudioPeakAndRms,
  convertVideoElementToGif,
  encodeAudioBufferToWavBlob,
  parseDurationList,
  renderProcessedAudioBuffer,
  sampleWaveformPeaks,
} from "@/tools/media/media-engine";
import { decodeImageFile } from "@/tools/images/image-engine";
import { downloadBlob } from "@/lib/processing/file-io";
import { formatBytes, formatMediaTime, replaceFileExtension } from "@/lib/utils/format";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { ToolWorkspaceProps } from "@/types/tools";

export default function MediaWorkspace({ tool, initialFiles }: ToolWorkspaceProps) {
  const notify = useWorkspaceStore((s) => s.notify);

  const [mediaFile, setMediaFile] = React.useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = React.useState<string>("");
  const [errorMsg, setErrorMsg] = React.useState("");

  // Audio state
  const [audioBuf, setAudioBuf] = React.useState<AudioBuffer | null>(null);
  const [audioStats, setAudioStats] = React.useState<{ peakDbfs: number; rmsDbfs: number } | null>(null);
  const [trimStart, setTrimStart] = React.useState(0);
  const [trimEnd, setTrimEnd] = React.useState(10);
  const [playbackSpeed, setPlaybackSpeed] = React.useState(1);
  const [normalizePeak, setNormalizePeak] = React.useState(false);
  const [processingAudio, setProcessingAudio] = React.useState(false);
  const waveformCanvasRef = React.useRef<HTMLCanvasElement>(null);

  // Recorder state
  const [recordingState, setRecordingState] = React.useState<"idle" | "recording" | "paused">("idle");
  const [recordedBlob, setRecordedBlob] = React.useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = React.useState("");
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);

  // Video state
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [videoMeta, setVideoMeta] = React.useState<{ width: number; height: number; duration: number } | null>(null);
  const [gifStart, setGifStart] = React.useState(0);
  const [gifDuration, setGifDuration] = React.useState(4);
  const [gifFps, setGifFps] = React.useState(10);
  const [gifWidth, setGifWidth] = React.useState(480);
  const [gifProgress, setGifProgress] = React.useState(0);
  const [gifBusy, setGifBusy] = React.useState(false);
  const [gifBlobUrl, setGifBlobUrl] = React.useState<{ blob: Blob; url: string } | null>(null);
  const gifAbortRef = React.useRef<AbortController | null>(null);

  // Media duration / GIF inspector
  const [durationInput, setDurationInput] = React.useState("03:45\n05:12\n12:08\n01:02:30");
  const [durationSpeed, setDurationSpeed] = React.useState(1);
  const [gifDims, setGifDims] = React.useState<{ width: number; height: number } | null>(null);

  const cleanupUrls = React.useCallback(() => {
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    if (gifBlobUrl) URL.revokeObjectURL(gifBlobUrl.url);
  }, [gifBlobUrl, mediaUrl, recordedUrl]);

  React.useEffect(() => {
    return () => {
      cleanupUrls();
      gifAbortRef.current?.abort();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [cleanupUrls]);

  const drawWaveform = React.useCallback((buf: AudioBuffer) => {
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const peaks = sampleWaveformPeaks(buf, 160);
    const barW = w / peaks.length;
    ctx.fillStyle = "#1D4ED8";
    peaks.forEach((p, idx) => {
      const barH = Math.max(2, p * (h * 0.88));
      const x = idx * barW;
      const y = (h - barH) / 2;
      ctx.fillRect(x + 0.5, y, Math.max(1, barW - 1), barH);
    });
  }, []);

  const loadMediaFile = React.useCallback(
    async (incoming: File[]) => {
      const f = incoming[0];
      if (!f) return;
      setErrorMsg("");
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
      const url = URL.createObjectURL(f);
      setMediaFile(f);
      setMediaUrl(url);

      if (tool.id === "audio-inspector-waveform" || tool.id === "audio-trimmer-normalizer") {
        try {
          const ctx = new AudioContext();
          const buf = await ctx.decodeAudioData(await f.arrayBuffer());
          await ctx.close();
          setAudioBuf(buf);
          setAudioStats(computeAudioPeakAndRms(buf));
          setTrimStart(0);
          setTrimEnd(Math.round(buf.duration * 100) / 100);
          requestAnimationFrame(() => drawWaveform(buf));
        } catch {
          setErrorMsg("Could not decode audio stream in this browser.");
        }
      } else if (tool.id === "gif-inspector") {
        try {
          const decoded = await decodeImageFile(f);
          setGifDims({ width: decoded.width, height: decoded.height });
          decoded.cleanup();
        } catch {
          setGifDims(null);
        }
      }
    },
    [drawWaveform, mediaUrl, tool.id],
  );

  React.useEffect(() => {
    if (!initialFiles || initialFiles.length === 0) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadMediaFile(initialFiles);
    });
    return () => {
      active = false;
    };
  }, [initialFiles, loadMediaFile]);

  if (tool.id === "audio-recorder") {
    const startRecording = async () => {
      setErrorMsg("");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        chunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        recorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
          if (recordedUrl) URL.revokeObjectURL(recordedUrl);
          setRecordedBlob(blob);
          setRecordedUrl(URL.createObjectURL(blob));
          stream.getTracks().forEach((t) => t.stop());
          setRecordingState("idle");
        };

        recorder.start(250);
        setRecordingState("recording");
      } catch {
        setErrorMsg("Microphone permission denied or unavailable in this environment.");
      }
    };

    return (
      <div className="space-y-4">
        {errorMsg ? <p role="alert" className="rounded bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">{errorMsg}</p> : null}
        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Local Microphone Recorder</h2></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)]">
              Audio captures directly in browser memory via MediaRecorder only after you click Start Recording.
            </p>
            <div className="flex flex-wrap gap-2">
              {recordingState === "idle" ? (
                <Button variant="primary" onClick={() => void startRecording()}>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  <span>Start Recording</span>
                </Button>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      if (!recorderRef.current) return;
                      if (recordingState === "recording") {
                        recorderRef.current.pause();
                        setRecordingState("paused");
                      } else {
                        recorderRef.current.resume();
                        setRecordingState("recording");
                      }
                    }}
                  >
                    {recordingState === "recording" ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                    <span>{recordingState === "recording" ? "Pause" : "Resume"}</span>
                  </Button>
                  <Button variant="danger" onClick={() => recorderRef.current?.stop()}>
                    <Square className="h-4 w-4" aria-hidden="true" />
                    <span>Stop</span>
                  </Button>
                </>
              )}
              {recordingState !== "idle" ? <Badge tone="warning">{recordingState}</Badge> : null}
            </div>

            {recordedUrl && recordedBlob ? (
              <div className="space-y-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <audio controls src={recordedUrl} className="w-full" />
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[var(--text-muted)]">{formatBytes(recordedBlob.size)}</span>
                  <Button size="sm" variant="primary" onClick={() => downloadBlob(recordedBlob, "recording.webm")}>
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download Recording</span>
                  </Button>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "gif-inspector") {
    const parsed = parseDurationList(durationInput);
    const adjustedSecs = parsed.totalSeconds / Math.max(0.25, durationSpeed);
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Media Playlist Duration Calculator</h2></CardHeader>
          <CardContent className="space-y-3">
            <label htmlFor="dur-in" className="block text-xs text-[var(--text-secondary)]">
              Enter track/video lengths (`SS`, `MM:SS`, or `HH:MM:SS` one per line)
            </label>
            <textarea id="dur-in" rows={6} value={durationInput} onChange={(e) => setDurationInput(e.target.value)} className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2.5 font-mono text-sm" />
            <div className="flex items-center gap-3">
              <label htmlFor="dur-spd" className="text-xs text-[var(--text-secondary)]">Playback Speed ({durationSpeed}×)</label>
              <input id="dur-spd" type="range" min={0.5} max={2.5} step={0.25} value={durationSpeed} onChange={(e) => setDurationSpeed(Number(e.target.value))} className="flex-1" />
            </div>
            <div className="flex items-center justify-between rounded bg-[var(--bg-subtle)] p-3 font-mono text-sm">
              <span>{parsed.entries.length} tracks · Raw {formatMediaTime(parsed.totalSeconds)}</span>
              <strong className="text-[var(--accent-text)]">At {durationSpeed}×: {formatMediaTime(adjustedSecs)}</strong>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><h2 className="text-sm font-semibold">GIF Image Inspector</h2></CardHeader>
          <CardContent className="space-y-3">
            <ToolFileDropzone accept="image/gif,.gif" label="Drop a .gif file to inspect" onFiles={(f) => void loadMediaFile(f)} compact />
            {mediaFile && mediaUrl ? (
              <div className="space-y-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl} alt="GIF preview" className="mx-auto max-h-44 object-contain" />
                <div className="flex flex-wrap gap-2">
                  <Badge tone="neutral">{mediaFile.name}</Badge>
                  <Badge tone="neutral">{formatBytes(mediaFile.size)}</Badge>
                  {gifDims ? <Badge tone="accent">{gifDims.width} × {gifDims.height} px</Badge> : null}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "audio-inspector-waveform" || tool.id === "audio-trimmer-normalizer") {
    return (
      <div className="space-y-6">
        <ToolFileDropzone accept="audio/*" label="Drop an audio file (MP3, WAV, M4A, OGG, FLAC)" onFiles={(f) => void loadMediaFile(f)} compact={Boolean(audioBuf)} />
        {errorMsg ? <p role="alert" className="text-xs text-[var(--danger)]">{errorMsg}</p> : null}

        {audioBuf ? (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{mediaFile?.name}</span>
                  <Badge tone="accent">{formatMediaTime(audioBuf.duration)}</Badge>
                  <Badge tone="neutral">{audioBuf.sampleRate} Hz · {audioBuf.numberOfChannels} ch</Badge>
                  {audioStats ? <Badge tone="neutral">Peak {audioStats.peakDbfs} dBFS · RMS {audioStats.rmsDbfs} dBFS</Badge> : null}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const c = waveformCanvasRef.current;
                    if (!c) return;
                    c.toBlob((b) => b && downloadBlob(b, "waveform.png"), "image/png");
                  }}
                >
                  Save Waveform PNG
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                <canvas ref={waveformCanvasRef} width={760} height={130} className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]" />
                {mediaUrl ? <audio controls src={mediaUrl} className="w-full" /> : null}
              </CardContent>
            </Card>

            {tool.id === "audio-trimmer-normalizer" ? (
              <Card>
                <CardHeader><h2 className="text-sm font-semibold">Trim, Normalize &amp; Export PCM WAV</h2></CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="trim-s" className="block text-xs text-[var(--text-secondary)]">Start (sec)</label>
                      <input id="trim-s" type="number" min={0} max={audioBuf.duration} step={0.1} value={trimStart} onChange={(e) => setTrimStart(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
                    </div>
                    <div>
                      <label htmlFor="trim-e" className="block text-xs text-[var(--text-secondary)]">End (sec)</label>
                      <input id="trim-e" type="number" min={0.1} max={audioBuf.duration} step={0.1} value={trimEnd} onChange={(e) => setTrimEnd(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
                    </div>
                    <div>
                      <label htmlFor="aud-spd" className="block text-xs text-[var(--text-secondary)]">Speed ({playbackSpeed}×)</label>
                      <input id="aud-spd" type="range" min={0.5} max={2} step={0.1} value={playbackSpeed} onChange={(e) => setPlaybackSpeed(Number(e.target.value))} className="mt-2.5 w-full" />
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={normalizePeak} onChange={(e) => setNormalizePeak(e.target.checked)} />
                    <span>Normalize peak loudness to -1.0 dBFS</span>
                  </label>
                  <div>
                    <Button
                      variant="primary"
                      disabled={processingAudio}
                      onClick={async () => {
                        setProcessingAudio(true);
                        try {
                          const rendered = await renderProcessedAudioBuffer(audioBuf, {
                            startSec: trimStart,
                            endSec: trimEnd,
                            normalizePeakDb: normalizePeak ? -1 : undefined,
                            playbackRate: playbackSpeed,
                          });
                          const wavBlob = encodeAudioBufferToWavBlob(rendered);
                          downloadBlob(wavBlob, replaceFileExtension(mediaFile?.name ?? "audio", "-edited.wav"));
                          notify("Exported PCM WAV audio", "success");
                        } finally {
                          setProcessingAudio(false);
                        }
                      }}
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>{processingAudio ? "Rendering WAV…" : "Render & Download WAV"}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  // Video Inspector & Video to GIF
  return (
    <div className="space-y-6">
      <ToolFileDropzone accept="video/*" label="Drop a video file (MP4, WebM, MOV)" onFiles={(f) => void loadMediaFile(f)} compact={Boolean(mediaUrl)} />
      {mediaUrl ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium">{mediaFile?.name}</span>
                {videoMeta ? (
                  <>
                    <Badge tone="accent">{videoMeta.width} × {videoMeta.height}</Badge>
                    <Badge tone="neutral">{formatMediaTime(videoMeta.duration)}</Badge>
                  </>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <video
                ref={videoRef}
                src={mediaUrl}
                controls
                onLoadedMetadata={() => {
                  const v = videoRef.current;
                  if (v) {
                    setVideoMeta({
                      width: v.videoWidth,
                      height: v.videoHeight,
                      duration: v.duration,
                    });
                    setGifDuration(Math.min(4, Math.max(0.5, v.duration)));
                  }
                }}
                className="max-h-96 w-full rounded bg-black"
              />
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <h2 className="text-sm font-semibold">
                {tool.id === "video-to-gif" ? "GIF Export Settings" : "Frame & Speed Controls"}
              </h2>
            </CardHeader>
            <CardContent className="space-y-4">
              {tool.id === "video-metadata-inspector" ? (
                <>
                  <div>
                    <label htmlFor="vid-spd" className="block text-xs text-[var(--text-secondary)]">
                      Preview Playback Rate ({playbackSpeed}×)
                    </label>
                    <input
                      id="vid-spd"
                      type="range"
                      min={0.25}
                      max={2}
                      step={0.25}
                      value={playbackSpeed}
                      onChange={(e) => {
                        const r = Number(e.target.value);
                        setPlaybackSpeed(r);
                        if (videoRef.current) videoRef.current.playbackRate = r;
                      }}
                      className="mt-1.5 w-full"
                    />
                  </div>
                  <Button
                    variant="primary"
                    onClick={() => {
                      const v = videoRef.current;
                      if (!v) return;
                      const canvas = document.createElement("canvas");
                      canvas.width = v.videoWidth || 640;
                      canvas.height = v.videoHeight || 360;
                      const ctx = canvas.getContext("2d");
                      if (!ctx) return;
                      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
                      canvas.toBlob((b) => b && downloadBlob(b, `frame-${Math.round(v.currentTime * 100)}ms.png`), "image/png");
                    }}
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Capture Current Frame (PNG)</span>
                  </Button>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div><label htmlFor="gif-s" className="text-[var(--text-secondary)]">Start (sec)</label><input id="gif-s" type="number" min={0} step={0.5} value={gifStart} onChange={(e) => setGifStart(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
                    <div><label htmlFor="gif-d" className="text-[var(--text-secondary)]">Duration (max 15s)</label><input id="gif-d" type="number" min={0.5} max={15} step={0.5} value={gifDuration} onChange={(e) => setGifDuration(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
                    <div><label htmlFor="gif-fps" className="text-[var(--text-secondary)]">FPS</label><input id="gif-fps" type="number" min={2} max={20} value={gifFps} onChange={(e) => setGifFps(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
                    <div><label htmlFor="gif-w" className="text-[var(--text-secondary)]">Width (px)</label><input id="gif-w" type="number" min={120} max={720} step={20} value={gifWidth} onChange={(e) => setGifWidth(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      disabled={gifBusy}
                      onClick={async () => {
                        const v = videoRef.current;
                        if (!v) return;
                        setGifBusy(true);
                        setGifProgress(0);
                        const ac = new AbortController();
                        gifAbortRef.current = ac;
                        try {
                          const blob = await convertVideoElementToGif(v, {
                            startSec: gifStart,
                            durationSec: gifDuration,
                            fps: gifFps,
                            width: gifWidth,
                            onProgress: setGifProgress,
                            signal: ac.signal,
                          });
                          if (gifBlobUrl) URL.revokeObjectURL(gifBlobUrl.url);
                          setGifBlobUrl({ blob, url: URL.createObjectURL(blob) });
                        } catch (e) {
                          setErrorMsg(e instanceof Error ? e.message : "GIF export failed");
                        } finally {
                          setGifBusy(false);
                        }
                      }}
                    >
                      <span>{gifBusy ? `Encoding GIF (${gifProgress}%)…` : "Convert to Animated GIF"}</span>
                    </Button>
                    {gifBusy ? (
                      <Button variant="danger" size="sm" onClick={() => gifAbortRef.current?.abort()}>
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </Button>
                    ) : null}
                  </div>
                  {gifBlobUrl ? (
                    <div className="space-y-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={gifBlobUrl.url} alt="Generated GIF preview" className="mx-auto max-h-40 object-contain" />
                      <div className="flex items-center justify-between text-xs">
                        <Badge tone="success">{formatBytes(gifBlobUrl.blob.size)}</Badge>
                        <Button size="sm" variant="primary" onClick={() => downloadBlob(gifBlobUrl.blob, replaceFileExtension(mediaFile?.name ?? "clip", ".gif"))}>
                          Download GIF
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
