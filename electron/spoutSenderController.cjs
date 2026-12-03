'use strict';

// electron/spoutSenderController.cjs
// Streams a dedicated visualizer window from Electron's compositor to the isolated Spout2
// helper. Frames are cropped from the fixed render surface, resized to 1920x1080 and streamed
// as BGRA; the native helper performs the channel conversion before sending to Spout.

const OUTPUT_WIDTH = 1920;
const OUTPUT_HEIGHT = 1080;
const MAX_FRAME_BYTES = OUTPUT_WIDTH * OUTPUT_HEIGHT * 4;

const validBounds = (value) => {
  if (!value || typeof value !== 'object') return null;
  const bounds = {
    x: Number(value.x),
    y: Number(value.y),
    width: Number(value.width),
    height: Number(value.height),
  };
  if (!Object.values(bounds).every(Number.isFinite)
    || bounds.x < 0 || bounds.y < 0 || bounds.width < 16 || bounds.height < 16) return null;
  return bounds;
};

function createSpoutSenderController({
  app,
  spawn,
  nativeImage,
  screen,
  getMainWindow,
  getCaptureWindow,
  resolveSenderPath,
  platform = process.platform,
  logger = console,
  initialFps = 60,
}) {
  let child = null;
  let frameSubscriptionActive = false;
  let captureBounds = null;
  let isWriting = false;
  let frames = 0;
  let lastError = null;
  let fps = initialFps === 30 ? 30 : 60;
  let lastCapturedAt = 0;

  const captureWindow = () => (getCaptureWindow ? getCaptureWindow() : getMainWindow());

  const stopSubscription = () => {
    const window = captureWindow();
    if (frameSubscriptionActive && window && !window.isDestroyed()) {
      try { window.webContents.endFrameSubscription(); } catch {}
    }
    frameSubscriptionActive = false;
  };

  const stop = () => {
    stopSubscription();
    captureBounds = null;
    const current = child;
    child = null;
    isWriting = false;
    if (current && !current.killed) {
      try { current.stdin.end(); } catch {}
    }
    return getStatus();
  };

  const getStatus = () => ({
    enabled: Boolean(child && !child.killed),
    running: Boolean(child && !child.killed && child.exitCode === null),
    senderName: 'VJ Lyric Animation',
    width: OUTPUT_WIDTH,
    height: OUTPUT_HEIGHT,
    fps,
    frames,
    error: lastError,
  });

  // Electron's beginFrameSubscription callback receives a NativeImage, not a Buffer.
  // Use its actual pixel dimensions: on Windows this is already a physical-pixel bitmap.
  const onFrame = (frameImage) => {
    const now = Date.now();
    if (now - lastCapturedAt < 1000 / fps) return;
    if (!child || child.killed || !captureBounds || isWriting || !frameImage || frameImage.isEmpty?.()) return;
    const window = captureWindow();
    if (!window || window.isDestroyed()) return;
    lastCapturedAt = now;

    try {
      const contentBounds = window.getContentBounds();
      const bitmapSize = frameImage.getSize();
      const frameWidth = Number(bitmapSize.width);
      const frameHeight = Number(bitmapSize.height);
      if (frameWidth < 1 || frameHeight < 1) return;

      // The subscribed image can differ from the window's logical dimensions on HiDPI displays.
      const scaleX = frameWidth / Math.max(1, contentBounds.width);
      const scaleY = frameHeight / Math.max(1, contentBounds.height);
      const rect = {
        x: Math.max(0, Math.round(captureBounds.x * scaleX)),
        y: Math.max(0, Math.round(captureBounds.y * scaleY)),
        width: Math.max(1, Math.round(captureBounds.width * scaleX)),
        height: Math.max(1, Math.round(captureBounds.height * scaleY)),
      };
      rect.width = Math.min(rect.width, frameWidth - rect.x);
      rect.height = Math.min(rect.height, frameHeight - rect.y);
      if (rect.x >= frameWidth || rect.y >= frameHeight || rect.width < 1 || rect.height < 1) return;

      const cropped = frameImage.crop(rect).resize({
        width: OUTPUT_WIDTH,
        height: OUTPUT_HEIGHT,
        quality: 'good',
      });
      const bgra = cropped.toBitmap();
      // Pass Electron's native BGRA bitmap directly to the helper. The native sender
      // converts channels in-place, avoiding a 2-million-pixel JavaScript loop at 60 FPS.
      if (bgra.length !== MAX_FRAME_BYTES) return;

      isWriting = true;
      const currentChild = child;
      const accepted = currentChild.stdin.write(bgra, (error) => {
        isWriting = false;
        if (error) {
          lastError = error.message;
          logger.warn('[Spout2] frame pipe write failed:', error);
        }
      });
      if (!accepted) {
        currentChild.stdin.once('drain', () => { isWriting = false; });
      }
      frames += 1;
    } catch (error) {
      lastError = error?.message || String(error);
      logger.warn('[Spout2] frame capture failed:', error);
    }
  };

  const start = () => {
    if (platform !== 'win32') {
      return { ...getStatus(), error: 'Spout2 output is available on Windows only.' };
    }
    if (child && !child.killed && child.exitCode === null) return getStatus();

    const binary = resolveSenderPath();
    if (!binary) {
      lastError = 'folia-spout-sender.exe was not found. Build it with npm run build:spout-sender.';
      return getStatus();
    }

    try {
      frames = 0;
      lastError = null;
      child = spawn(binary, [
        '--name', 'VJ Lyric Animation',
        '--width', String(OUTPUT_WIDTH),
        '--height', String(OUTPUT_HEIGHT),
        '--fps', String(fps),
      ], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });

      const senderProcess = child;
      senderProcess.stdout.setEncoding('utf8');
      let pending = '';
      senderProcess.stdout.on('data', chunk => {
        pending += chunk;
        const lines = pending.split(/\r?\n/);
        pending = lines.pop() || '';
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const event = JSON.parse(line);
            if (event.event === 'error') {
              lastError = event.detail || 'Spout2 sender reported an error.';
              logger.warn('[Spout2]', lastError);
            } else if (event.event === 'ready') {
              logger.info('[Spout2] sender ready:', event.detail);
            }
          } catch {
            logger.warn('[Spout2] helper output:', line);
          }
        }
      });
      senderProcess.stderr.setEncoding('utf8');
      senderProcess.stderr.on('data', chunk => logger.warn('[Spout2] helper stderr:', chunk.trim()));
      senderProcess.on('error', error => {
        lastError = error.message;
        logger.warn('[Spout2] helper process failed:', error);
        stopSubscription();
        if (child === senderProcess) child = null;
      });
      senderProcess.on('exit', (code, signal) => {
        if (child === senderProcess) child = null;
        stopSubscription();
        if (code !== 0 && code !== null && !lastError) {
          lastError = `Spout2 sender exited with code ${code}${signal ? ` (${signal})` : ''}.`;
        }
      });
      if (captureBounds) setBounds(captureBounds);
      return getStatus();
    } catch (error) {
      lastError = error?.message || String(error);
      child = null;
      return getStatus();
    }
  };

  const setFps = (value) => {
    const nextFps = Number(value);
    if (nextFps !== 30 && nextFps !== 60) return getStatus();
    if (nextFps === fps) return getStatus();

    const bounds = captureBounds;
    const wasRunning = Boolean(child && !child.killed && child.exitCode === null);
    stop();
    fps = nextFps;
    captureBounds = bounds;
    lastCapturedAt = 0;

    if (wasRunning) {
      start();
      if (captureBounds) setBounds(captureBounds);
    }
    return getStatus();
  };

  const setBounds = (value) => {
    captureBounds = validBounds(value);
    const window = captureWindow();
    if (!captureBounds) {
      stopSubscription();
      return false;
    }
    if (!child || child.killed || child.exitCode !== null || !window || window.isDestroyed()) return false;
    if (!frameSubscriptionActive) {
      try {
        window.webContents.beginFrameSubscription(true, onFrame);
        frameSubscriptionActive = true;
      } catch (error) {
        lastError = error?.message || String(error);
        logger.warn('[Spout2] could not subscribe to compositor frames:', error);
        return false;
      }
    }
    return true;
  };

  app?.on?.('before-quit', stop);
  return { start, stop, setBounds, setFps, getStatus };
}

module.exports = { createSpoutSenderController, validBounds, OUTPUT_WIDTH, OUTPUT_HEIGHT };
