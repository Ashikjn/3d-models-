import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { ExportProgressState, VideoExportSettings } from '../types/studio';
import { VIDEO_DIMENSIONS } from '../types/studio';

export interface FrameRenderContext {
  canvas: HTMLCanvasElement;
  beginExportSize: (width: number, height: number) => void;
  endExportSize: () => void;
  renderAtTime: (timeSec: number, dt: number, progress01: number, cameraMotion: VideoExportSettings['cameraMotion']) => void;
}

const H264_CODECS = [
  'avc1.4d002a', // Main Profile Level 4.2 (1080p60)
  'avc1.64002a', // High Profile Level 4.2
  'avc1.42002a', // Baseline Profile Level 4.2
  'avc1.4d0028', // Main Profile Level 4.0 (1080p30)
  'avc1.420028', // Baseline Profile Level 4.0
  'avc1.42001f', // Baseline Level 3.1
];

async function findSupportedH264Config(
  width: number,
  height: number,
  fps: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  for (const codec of H264_CODECS) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate: width >= 1920 || height >= 1920 ? 9_000_000 : 5_500_000,
      framerate: fps,
      hardwareAcceleration: 'prefer-hardware',
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) {
        return config;
      }
      // Retry without hardware preference
      const swConfig: VideoEncoderConfig = { ...config, hardwareAcceleration: 'no-preference' };
      const swSupport = await VideoEncoder.isConfigSupported(swConfig);
      if (swSupport.supported) {
        return swConfig;
      }
    } catch {
      // Try next codec string
    }
  }
  return null;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function exportCharacterVideo(
  ctx: FrameRenderContext,
  settings: VideoExportSettings,
  onProgress: (state: ExportProgressState) => void,
  signal: AbortSignal
): Promise<{ blob: Blob; filename: string; format: 'MP4' | 'WEBM' }> {
  const { width, height } = VIDEO_DIMENSIONS[settings.aspect];
  const fps = settings.fps;
  const totalFrames = Math.max(1, Math.round(settings.durationSec * fps));
  const dt = 1 / fps;

  const h264Config = await findSupportedH264Config(width, height, fps);

  if (h264Config) {
    return exportWithWebCodecsMP4(ctx, h264Config, width, height, fps, totalFrames, dt, settings.cameraMotion, onProgress, signal);
  }

  return exportWithMediaRecorderFallback(ctx, width, height, fps, totalFrames, dt, settings.cameraMotion, onProgress, signal);
}

async function exportWithWebCodecsMP4(
  ctx: FrameRenderContext,
  encoderConfig: VideoEncoderConfig,
  width: number,
  height: number,
  fps: number,
  totalFrames: number,
  dt: number,
  cameraMotion: VideoExportSettings['cameraMotion'],
  onProgress: (state: ExportProgressState) => void,
  signal: AbortSignal
): Promise<{ blob: Blob; filename: string; format: 'MP4' }> {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
    },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encodeError: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  encoder.configure(encoderConfig);
  ctx.beginExportSize(width, height);

  try {
    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let i = 0; i < totalFrames; i++) {
      if (signal.aborted) {
        throw new DOMException('Render canceled', 'AbortError');
      }
      if (encodeError) {
        throw encodeError;
      }

      const t = i * dt;
      const progress01 = totalFrames > 1 ? i / (totalFrames - 1) : 1;
      ctx.renderAtTime(t, dt, progress01, cameraMotion);

      const frame = new VideoFrame(ctx.canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });

      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();

      // Backpressure wait if encoder queue grows
      while (encoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 4));
      }

      if (i % 3 === 0 || i === totalFrames - 1) {
        onProgress({
          isExporting: true,
          phase: 'rendering',
          progress: (i + 1) / totalFrames,
          currentFrame: i + 1,
          totalFrames,
          message: `Encoding frame ${i + 1} of ${totalFrames} (${width}×${height})`,
          formatLabel: 'MP4',
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress({
      isExporting: true,
      phase: 'muxing',
      progress: 0.98,
      currentFrame: totalFrames,
      totalFrames,
      message: 'Finalizing MP4 container...',
      formatLabel: 'MP4',
    });

    await encoder.flush();
    encoder.close();
    muxer.finalize();

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    return {
      blob,
      filename: `flatcast-character-${width}x${height}-${fps}fps.mp4`,
      format: 'MP4',
    };
  } catch (err) {
    try {
      if (encoder.state !== 'closed') encoder.close();
    } catch {
      // ignore
    }
    throw err;
  } finally {
    ctx.endExportSize();
  }
}

async function exportWithMediaRecorderFallback(
  ctx: FrameRenderContext,
  width: number,
  height: number,
  fps: number,
  totalFrames: number,
  dt: number,
  cameraMotion: VideoExportSettings['cameraMotion'],
  onProgress: (state: ExportProgressState) => void,
  signal: AbortSignal
): Promise<{ blob: Blob; filename: string; format: 'MP4' | 'WEBM' }> {
  const candidates = [
    { mime: 'video/mp4;codecs=avc1', format: 'MP4' as const, ext: 'mp4' },
    { mime: 'video/mp4', format: 'MP4' as const, ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', format: 'WEBM' as const, ext: 'webm' },
    { mime: 'video/webm', format: 'WEBM' as const, ext: 'webm' },
  ];

  const chosen =
    candidates.find((c) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) ??
    candidates[3];

  ctx.beginExportSize(width, height);
  const stream = ctx.canvas.captureStream(fps);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType: chosen.mime,
    videoBitsPerSecond: 6_000_000,
  });

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: chosen.mime }));
    };
  });

  recorder.start(100);

  try {
    const intervalMs = 1000 / fps;
    for (let i = 0; i < totalFrames; i++) {
      if (signal.aborted) {
        recorder.stop();
        throw new DOMException('Render canceled', 'AbortError');
      }

      const t = i * dt;
      const progress01 = totalFrames > 1 ? i / (totalFrames - 1) : 1;
      ctx.renderAtTime(t, dt, progress01, cameraMotion);

      onProgress({
        isExporting: true,
        phase: 'rendering',
        progress: (i + 1) / totalFrames,
        currentFrame: i + 1,
        totalFrames,
        message: `Recording frame ${i + 1} of ${totalFrames} (${chosen.format})`,
        formatLabel: chosen.format,
      });

      await new Promise((r) => setTimeout(r, intervalMs));
    }

    recorder.stop();
    const blob = await stopPromise;
    return {
      blob,
      filename: `flatcast-character-${width}x${height}-${fps}fps.${chosen.ext}`,
      format: chosen.format,
    };
  } finally {
    stream.getTracks().forEach((tr) => tr.stop());
    ctx.endExportSize();
  }
}
