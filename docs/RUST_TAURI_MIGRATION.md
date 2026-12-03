# Rust + Tauri v2 + WebAssembly Architecture Guide

## Overview

PK Khmer Type pairs a shared pure-Rust computational core (`crates/pk-khmer-core`) with two thin targets:
1. **WebAssembly (`crates/pk-khmer-wasm`)** via `wasm-pack` for browser deployments (GitHub Pages / PWA).
2. **Tauri v2 Desktop (`src-tauri`)** using native OS WebView2 and Rust IPC commands for Windows x64 distribution.

## Shared Core Modules (`crates/pk-khmer-core`)

| Module | Responsibility | Verified By |
| :--- | :--- | :--- |
| `unicode.rs` | Khmer two-part vowel canonicalization (`normalize_input`), space equivalence (`\u200B` / ` `), atomic cluster slicing (`split_into_typing_units`) | `cargo test` (`unicode::tests::*`) |
| `engine.rs` | Hot-path `TypingSession` cursor tracking, mistake counters, net WPM calculation, and backspace correction | `cargo test` (`engine::tests::*`) |
| `adaptive.rs` | Unit classification (`locked`, `active`, `weak`, `needs-practice`, `strong`), drill weights, and deterministic Mulberry32 PRNG | `cargo test` (`adaptive::tests::*`) |
| `curriculum.rs` | Zero-dependency JSON parser and full structural validator across `english`, `nida`, and `standard` (276 lessons) | `cargo test` (`curriculum::tests::*`) |

## Build & Verification Commands

### 1. Run Pure Rust Core & Curriculum Tests (Works Offline)
```bash
cargo test
```

### 2. Compile WebAssembly Target (`js/wasm/`)
Prerequisite:
```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-pack
```
Build:
```bash
npm run wasm:build
```

### 3. Build Native Windows Installer (Tauri v2)
Prerequisites:
- Microsoft Visual Studio C++ Build Tools (Desktop development with C++)
- NSIS (`makensis`) for Windows Setup `.exe` bundling
- `@tauri-apps/cli` (`npm install -D @tauri-apps/cli@^2`)

Build & replace `downloads/KhmerKeyboard-Setup.exe`:
```bash
npm run tauri build
```
The compiled NSIS installer is emitted under `src-tauri/target/release/bundle/nsis/`.
