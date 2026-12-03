#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use pk_khmer_core::unicode::{normalize_input, split_into_typing_units};

include!(concat!(env!("OUT_DIR"), "/embedded_assets.rs"));

const DESKTOP_FAVICON_TAGS: &str = r#"<head>
<link rel="icon" type="image/x-icon" href="/favicon.ico?v=240">
<link rel="shortcut icon" type="image/x-icon" href="/favicon.ico?v=240">"#;

const DESKTOP_HEARTBEAT_SCRIPT: &str = r#"<script>(function(){
  if (location.hostname !== '127.0.0.1') return;
  function hb(){ fetch('/api/rust/heartbeat').catch(function(){}); }
  hb();
  setInterval(hb, 1200);
  window.addEventListener('pagehide', function(){
    try { navigator.sendBeacon('/api/rust/close'); } catch(e){}
  });
})();</script></body>"#;

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn find_edge_or_chrome() -> Option<PathBuf> {
    let candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ];
    for c in candidates {
        let p = PathBuf::from(c);
        if p.exists() {
            return Some(p);
        }
    }
    None
}

fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 4);
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c => out.push(c),
        }
    }
    out
}

fn write_http(stream: &mut TcpStream, status: &str, content_type: &str, body: &[u8]) {
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(body);
    let _ = stream.flush();
}

fn resolve_asset(path: &str) -> Option<(&'static str, &'static [u8])> {
    let clean = path.replace("%20", " ");
    let mapped = match clean.as_str() {
        "/" => "/index.html",
        "/favicon.ico" => "/assets/pk-khmer-type.ico",
        "/rei" | "/rei/" => "/rei/index.html",
        "/launch" | "/launch/" => "/launch/index.html",
        "/Documents" | "/Documents/" | "/documents" | "/documents/" => "/Documents/index.html",
        other => other,
    };

    if let Some(hit) = lookup_asset(mapped) {
        return Some(hit);
    }

    if let Some(rest) = mapped.strip_prefix("/rei/assets/") {
        let fallback = format!("/assets/{rest}");
        if let Some(hit) = lookup_asset(&fallback) {
            return Some(hit);
        }
    }

    if let Some(rest) = mapped.strip_prefix("/documents/") {
        let fallback = format!("/Documents/{rest}");
        if let Some(hit) = lookup_asset(&fallback) {
            return Some(hit);
        }
    }

    None
}

fn inject_desktop_html(raw: &[u8]) -> Vec<u8> {
    let mut html = String::from_utf8_lossy(raw).into_owned();
    if !html.contains("/favicon.ico") {
        if html.contains("<head>") {
            html = html.replacen("<head>", DESKTOP_FAVICON_TAGS, 1);
        } else {
            html = html.replacen(
                "</head>",
                "<link rel=\"icon\" type=\"image/x-icon\" href=\"/favicon.ico?v=240\">\n</head>",
                1,
            );
        }
    }
    html = html.replacen("</body>", DESKTOP_HEARTBEAT_SCRIPT, 1);
    html.into_bytes()
}

struct ServerState {
    running: AtomicBool,
    seen_client: AtomicBool,
    last_ping_ms: AtomicU64,
    close_requested_ms: AtomicU64,
}

fn handle_client(mut stream: TcpStream, state: &Arc<ServerState>) {
    let mut buf = [0u8; 16384];
    let n = match stream.read(&mut buf) {
        Ok(n) if n > 0 => n,
        _ => return,
    };
    let req = String::from_utf8_lossy(&buf[..n]);
    let first_line = req.lines().next().unwrap_or("");
    let mut parts = first_line.split_whitespace();
    let method = parts.next().unwrap_or("GET");
    let raw_path = parts.next().unwrap_or("/");
    let path = raw_path.split('?').next().unwrap_or("/");

    let body_start = req.find("\r\n\r\n").map(|i| i + 4).unwrap_or(req.len());
    let req_body = &req[body_start..];

    state.last_ping_ms.store(now_ms(), Ordering::Relaxed);
    if method == "GET" {
        // Any active page load or asset fetch cancels a prior pagehide close timer (cross-page navigation).
        state.close_requested_ms.store(0, Ordering::Relaxed);
    }

    match (method, path) {
        ("GET", "/api/rust/heartbeat") => {
            state.seen_client.store(true, Ordering::Relaxed);
            write_http(&mut stream, "200 OK", "application/json", b"{\"ok\":true}");
        }
        ("POST", "/api/rust/close") => {
            state.close_requested_ms.store(now_ms().max(1), Ordering::Relaxed);
            write_http(&mut stream, "200 OK", "application/json", b"{\"closing\":true}");
        }
        ("GET", "/api/rust/health") => {
            let json = br#"{"app":"PK Khmer Type","backend":"pk-khmer-desktop-rust","version":"2.4.0","lessons":276}"#;
            write_http(&mut stream, "200 OK", "application/json", json);
        }
        ("POST", "/api/rust/normalize") => {
            let normalized = normalize_input(req_body);
            let json = format!("{{\"normalized\":\"{}\"}}", json_escape(&normalized));
            write_http(&mut stream, "200 OK", "application/json", json.as_bytes());
        }
        ("POST", "/api/rust/units") => {
            let units = split_into_typing_units(req_body, "nida");
            let items: Vec<String> = units.iter().map(|u| format!("\"{}\"", json_escape(u))).collect();
            let json = format!("{{\"units\":[{}]}}", items.join(","));
            write_http(&mut stream, "200 OK", "application/json", json.as_bytes());
        }
        ("GET", _) => {
            if let Some((mime, bytes)) = resolve_asset(path) {
                if mime.starts_with("text/html") {
                    state.seen_client.store(true, Ordering::Relaxed);
                    let injected = inject_desktop_html(bytes);
                    write_http(&mut stream, "200 OK", mime, &injected);
                } else {
                    write_http(&mut stream, "200 OK", mime, bytes);
                }
            } else if let Some((_, bytes)) = lookup_asset("/404.html") {
                let injected = inject_desktop_html(bytes);
                write_http(&mut stream, "404 Not Found", "text/html; charset=utf-8", &injected);
            } else {
                write_http(&mut stream, "404 Not Found", "text/plain; charset=utf-8", b"Not Found");
            }
        }
        _ => {
            write_http(&mut stream, "404 Not Found", "text/plain; charset=utf-8", b"Not Found");
        }
    }
}

fn main() {
    if std::env::args().any(|a| a == "--check") {
        let units = split_into_typing_units("កុំទោះ", "nida");
        let assets_ok = resolve_asset("/").is_some()
            && resolve_asset("/rei.html").is_some()
            && resolve_asset("/favicon.ico").is_some()
            && resolve_asset("/welcome.html").is_some();
        if units == ["ក", "ុំ", "ទ", "ោះ"] && assets_ok {
            std::process::exit(0);
        }
        std::process::exit(1);
    }

    // Prefer fixed port 49271 so localStorage lesson progress persists across restarts.
    let listener = TcpListener::bind("127.0.0.1:49271")
        .or_else(|_| TcpListener::bind("127.0.0.1:0"))
        .expect("failed to bind local desktop server");
    let port = listener.local_addr().expect("failed to get port").port();
    let _ = listener.set_nonblocking(true);

    let start_time = now_ms();
    let state = Arc::new(ServerState {
        running: AtomicBool::new(true),
        seen_client: AtomicBool::new(false),
        last_ping_ms: AtomicU64::new(start_time),
        close_requested_ms: AtomicU64::new(0),
    });
    let srv_state = Arc::clone(&state);

    let server_thread = thread::spawn(move || {
        while srv_state.running.load(Ordering::Relaxed) {
            match listener.accept() {
                Ok((stream, _)) => {
                    let st = Arc::clone(&srv_state);
                    thread::spawn(move || handle_client(stream, &st));
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    thread::sleep(Duration::from_millis(12));
                }
                Err(_) => break,
            }
        }
    });

    let app_url = format!("http://127.0.0.1:{port}/");
    let local_app_data = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| ".".to_string());
    let profile_dir = PathBuf::from(local_app_data).join("PKKhmerType").join("webview-profile");
    let _ = std::fs::create_dir_all(&profile_dir);

    let mut child_opt = if let Some(browser) = find_edge_or_chrome() {
        Command::new(browser)
            .arg(format!("--app={app_url}"))
            .arg(format!("--user-data-dir={}", profile_dir.display()))
            .arg("--class=PK Khmer Type")
            .arg("--window-size=1360,860")
            .arg("--no-first-run")
            .arg("--no-default-browser-check")
            .spawn()
            .ok()
    } else {
        let _ = Command::new("cmd").args(["/C", "start", "", &app_url]).status();
        None
    };

    // Keep server alive even if Edge delegates to Startup Boost or user navigates across pages.
    loop {
        if !state.running.load(Ordering::Relaxed) {
            break;
        }
        let now = now_ms();
        let close_req = state.close_requested_ms.load(Ordering::Relaxed);
        if close_req > 0 && now.saturating_sub(close_req) > 1800 {
            break;
        }
        let elapsed_since_ping = now.saturating_sub(state.last_ping_ms.load(Ordering::Relaxed));
        if state.seen_client.load(Ordering::Relaxed) {
            if elapsed_since_ping > 6000 {
                break;
            }
        } else if elapsed_since_ping > 25000 {
            break;
        }

        if let Some(ref mut child) = child_opt {
            if let Ok(Some(_)) = child.try_wait() {
                if close_req == 0 {
                    // Edge child exited (either closed by user or delegated to Startup Boost).
                    // Wait for client heartbeat if loaded, otherwise brief grace period.
                }
            }
        }
        thread::sleep(Duration::from_millis(120));
    }

    state.running.store(false, Ordering::Relaxed);
    let _ = server_thread.join();
}
