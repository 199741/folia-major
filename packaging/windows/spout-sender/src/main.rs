// packaging/windows/spout-sender/src/main.rs
// Standalone Spout2 sender for Folia Major. The Electron main process owns this child process
// and streams tightly packed BGRA frames to stdin. Keeping the Spout SDK in a separate process
// isolates native GPU/driver failures from the Electron main process.
//
// stdin protocol: tightly packed BGRA frames, exactly width * height * 4 bytes per frame.
// The helper swaps red/blue in-place to RGBA before handing the pixels to the Spout SDK.
// stdout protocol: JSONL lifecycle/diagnostic events for the parent process.

use std::io::{self, Read};
use std::time::{Duration, Instant};

const DEFAULT_NAME: &str = "VJ Lyric Animation";
const MAX_WIDTH: u32 = 4096;
const MAX_HEIGHT: u32 = 2160;
const MAX_FPS: u32 = 60;

struct Config {
    name: String,
    width: u32,
    height: u32,
    fps: u32,
}

fn parse_args() -> Result<Config, String> {
    let mut name = DEFAULT_NAME.to_string();
    let mut width = 1920u32;
    let mut height = 1080u32;
    let mut fps = 60u32;
    let mut args = std::env::args().skip(1);

    while let Some(arg) = args.next() {
        let value = args.next().ok_or_else(|| format!("missing value for {arg}"))?;
        match arg.as_str() {
            "--name" => {
                let trimmed = value.trim();
                if trimmed.is_empty() || trimmed.len() > 255 {
                    return Err("sender name must contain 1-255 UTF-8 bytes".to_string());
                }
                name = trimmed.to_string();
            }
            "--width" => width = value.parse().map_err(|_| "invalid --width".to_string())?,
            "--height" => height = value.parse().map_err(|_| "invalid --height".to_string())?,
            "--fps" => fps = value.parse().map_err(|_| "invalid --fps".to_string())?,
            _ => return Err(format!("unknown argument: {arg}")),
        }
    }

    if width == 0 || width > MAX_WIDTH || height == 0 || height > MAX_HEIGHT {
        return Err(format!("dimensions must be within 1x1 and {MAX_WIDTH}x{MAX_HEIGHT}"));
    }
    if fps == 0 || fps > MAX_FPS {
        return Err(format!("fps must be between 1 and {MAX_FPS}"));
    }

    Ok(Config { name, width, height, fps })
}

fn emit(event: &str, detail: &str) {
    // All interpolated strings are escaped by serde-free JSON string escaping.
    let escaped = detail.replace('\\', "\\\\").replace('"', "\\\"").replace('\n', "\\n");
    println!("{{\"event\":\"{event}\",\"detail\":\"{escaped}\"}}");
}

fn run() -> Result<(), String> {
    let config = parse_args()?;
    let frame_len = (config.width as usize)
        .checked_mul(config.height as usize)
        .and_then(|pixels| pixels.checked_mul(4))
        .ok_or_else(|| "frame size overflow".to_string())?;
    let mut frame = vec![0u8; frame_len];

    let mut sender = spout2::dx::Sender::new(&config.name)
        .map_err(|error| format!("Spout sender initialization failed: {error}"))?;

    emit(
        "ready",
        &format!(
            "name={},width={},height={},fps={},sdk={}",
            sender.name(),
            config.width,
            config.height,
            config.fps,
            spout2::sdk_version()
        ),
    );

    let frame_interval = Duration::from_secs_f64(1.0 / config.fps as f64);
    let mut last_sent = Instant::now();
    let mut frames = 0u64;
    let mut report_at = Instant::now();

    loop {
        // Read the first byte separately so a clean EOF is distinguishable from a truncated frame.
        match io::stdin().read_exact(&mut frame[..1]) {
            Ok(()) => {}
            Err(error) if error.kind() == io::ErrorKind::UnexpectedEof => break,
            Err(error) => return Err(format!("stdin read failed: {error}")),
        }
        io::stdin()
            .read_exact(&mut frame[1..])
            .map_err(|error| format!("truncated frame on stdin: {error}"))?;

        // Electron NativeImage supplies BGRA on Windows. Convert to the RGBA format expected
        // by spout2-rs in optimized native code rather than doing this per-pixel in JavaScript.
        for pixel in frame.chunks_exact_mut(4) {
            pixel.swap(0, 2);
        }

        // The producer normally paces frames. This guard prevents accidental overrun from
        // flooding the Spout sender if a caller sends faster than its configured frame rate.
        let now = Instant::now();
        if let Some(wait) = frame_interval.checked_sub(now.duration_since(last_sent)) {
            std::thread::sleep(wait);
        }

        sender
            .send_image(&frame, config.width, config.height)
            .map_err(|error| format!("Spout frame send failed: {error}"))?;
        last_sent = Instant::now();
        frames += 1;

        if report_at.elapsed() >= Duration::from_secs(2) {
            emit("stats", &format!("frames={frames},fps={:.1}", sender.fps()));
            report_at = Instant::now();
        }
    }

    emit("stopped", &format!("frames={frames}"));
    Ok(())
}

fn main() {
    if let Err(error) = run() {
        emit("error", &error);
        std::process::exit(1);
    }
}
