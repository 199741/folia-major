# folia-spout-sender

Windows x64 Spout2 sender process used by Folia Major.

The process owns the Spout2 DirectX 11 sender and accepts raw, tightly packed RGBA frames on
stdin. It emits JSON Lines lifecycle events on stdout. EOF on stdin releases the sender cleanly.

Default sender name: **VJ Lyric Animation**.

Arguments:

- `--name` sender name (default: `VJ Lyric Animation`)
- `--width` frame width (default: 1920; maximum: 4096)
- `--height` frame height (default: 1080; maximum: 2160)
- `--fps` frame-rate ceiling (default: 60; maximum: 60)

The Electron process must send exactly `width * height * 4` bytes per frame. Pixel data is RGBA,
8 bits per channel. The child process is deliberately isolated from Electron so GPU driver or
native SDK failures do not directly crash the UI process.

Build on Windows x64 with the MSVC Rust toolchain:

```powershell
cargo build --release
```

The Spout2 Rust binding bundles the BSD-2-Clause Spout2 SDK. See the dependency's license and
upstream Spout2 license notices for redistribution requirements.
