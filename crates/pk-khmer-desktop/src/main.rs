#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::io::{Read, Write};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use pk_khmer_core::unicode::{normalize_input, split_into_typing_units};

include!(concat!(env!("OUT_DIR"), "/embedded_assets.rs"));

const DESKTOP_PORT: u16 = 49271;

const DESKTOP_FAVICON_TAGS: &str = r#"
<link rel="icon" type="image/x-icon" href="/favicon.ico?v=240">
<link rel="shortcut icon" type="image/x-icon" href="/favicon.ico?v=240">
<link rel="icon" type="image/png" sizes="48x48" href="/icon-48.png?v=240">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=240">"#;

const DESKTOP_LIFECYCLE_SCRIPT: &str = r#"<script>(function(){
  var h = location.hostname;
  if (h !== '127.0.0.1' && h !== 'localhost' && h !== '::1') return;
  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.getRegistrations().then(function(regs){
        for (var i = 0; i < regs.length; i++) { regs[i].unregister(); }
      }).catch(function(){});
    } catch(e){}
  }
  var es = null;
  function connectEvents(){
    if (typeof EventSource === 'undefined') return;
    try {
      es = new EventSource('/api/rust/events');
      es.onerror = function(){
        try { es.close(); } catch(e){}
        es = null;
        setTimeout(connectEvents, 800);
      };
    } catch(e){}
  }
  connectEvents();
  function hb(){ fetch('/api/rust/heartbeat', { cache: 'no-store' }).catch(function(){}); }
  hb();
  setInterval(hb, 4000);
  window.addEventListener('pagehide', function(){
    if (es) { try { es.close(); } catch(e){} es = null; }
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

fn spawn_desktop_window(app_url: &str) -> Option<std::process::Child> {
    let local_app_data = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| ".".to_string());
    let profile_dir = PathBuf::from(local_app_data)
        .join("PKKhmerType")
        .join("webview-profile");
    let _ = std::fs::create_dir_all(&profile_dir);

    if let Some(browser) = find_edge_or_chrome() {
        Command::new(browser)
            .arg(format!("--app={app_url}"))
            .arg(format!("--user-data-dir={}", profile_dir.display()))
            .arg("--class=PK Khmer Type")
            .arg("--window-size=1600,940")
            .arg("--no-first-run")
            .arg("--no-default-browser-check")
            .arg("--hide-crash-restore-bubble")
            .arg("--disable-session-crashed-bubble")
            .arg("--disable-features=msEdgeRestoreSession")
            .arg("--disable-background-timer-throttling")
            .arg("--disable-renderer-backgrounding")
            .spawn()
            .ok()
    } else {
        let _ = Command::new("cmd").args(["/C", "start", "", app_url]).status();
        None
    }
}

fn is_existing_server_alive(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(220)) else {
        return false;
    };
    let _ = stream.set_read_timeout(Some(Duration::from_millis(350)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(350)));
    let req = format!(
        "GET /api/rust/health HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n"
    );
    if stream.write_all(req.as_bytes()).is_err() {
        return false;
    }
    let mut resp = [0u8; 1024];
    let n = stream.read(&mut resp).unwrap_or(0);
    if n == 0 {
        return false;
    }
    let text = String::from_utf8_lossy(&resp[..n]);
    text.contains("pk-khmer-desktop-rust")
}

fn bind_desktop_listener(preferred_port: u16) -> TcpListener {
    let preferred_addr = format!("127.0.0.1:{preferred_port}");
    for _ in 0..20 {
        if let Ok(l) = TcpListener::bind(&preferred_addr) {
            return l;
        }
        thread::sleep(Duration::from_millis(50));
    }
    TcpListener::bind("127.0.0.1:0").expect("failed to bind local desktop server")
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

fn write_http(
    stream: &mut TcpStream,
    status: &str,
    content_type: &str,
    body: &[u8],
    head_only: bool,
) {
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nCache-Control: no-cache, no-store, must-revalidate\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    if !head_only && !body.is_empty() {
        let _ = stream.write_all(body);
    }
    let _ = stream.flush();
}

fn resolve_asset(path: &str) -> Option<(&'static str, &'static [u8])> {
    let clean = path.split('#').next().unwrap_or(path).replace("%20", " ");
    let mapped = match clean.as_str() {
        "/" | "" => "/index.html",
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

fn find_ascii_ci(haystack: &str, needle: &str) -> Option<usize> {
    let h = haystack.as_bytes();
    let n = needle.as_bytes();
    if n.is_empty() || h.len() < n.len() {
        return None;
    }
    h.windows(n.len())
        .position(|win| win.eq_ignore_ascii_case(n))
}

fn inject_desktop_html(raw: &[u8]) -> Vec<u8> {
    let mut html = String::from_utf8_lossy(raw).into_owned();
    if !html.contains("/favicon.ico") {
        if let Some(pos) = find_ascii_ci(&html, "<head") {
            if let Some(rel_end) = html[pos..].find('>') {
                let insert_at = pos + rel_end + 1;
                html.insert_str(insert_at, DESKTOP_FAVICON_TAGS);
            }
        } else if let Some(pos) = find_ascii_ci(&html, "</head>") {
            html.insert_str(pos, DESKTOP_FAVICON_TAGS);
        }
    }

    if !html.contains("/api/rust/events") {
        if let Some(pos) = find_ascii_ci(&html, "</body>") {
            let mut out = String::with_capacity(html.len() + DESKTOP_LIFECYCLE_SCRIPT.len());
            out.push_str(&html[..pos]);
            out.push_str(DESKTOP_LIFECYCLE_SCRIPT);
            out.push_str(&html[pos + "</body>".len()..]);
            html = out;
        } else {
            html.push_str(DESKTOP_LIFECYCLE_SCRIPT);
        }
    }

    html.into_bytes()
}

struct ServerState {
    running: AtomicBool,
    seen_client: AtomicBool,
    last_ping_ms: AtomicU64,
    active_streams: AtomicUsize,
}

struct StreamGuard<'a> {
    state: &'a ServerState,
}

impl<'a> StreamGuard<'a> {
    fn enter(state: &'a ServerState) -> Self {
        state.active_streams.fetch_add(1, Ordering::AcqRel);
        Self { state }
    }
}

impl Drop for StreamGuard<'_> {
    fn drop(&mut self) {
        self.state.active_streams.fetch_sub(1, Ordering::AcqRel);
        self.state.last_ping_ms.store(now_ms(), Ordering::Relaxed);
    }
}

struct ParsedRequest {
    method: String,
    path: String,
    body: String,
}

fn parse_http_request_bytes(buf: &[u8]) -> Option<ParsedRequest> {
    let header_end = buf.windows(4).position(|w| w == b"\r\n\r\n")?;
    let header_str = String::from_utf8_lossy(&buf[..header_end]);
    let first_line = header_str.lines().next()?;
    let mut parts = first_line.split_whitespace();
    let method = parts.next()?.to_string();
    let raw_path = parts.next().unwrap_or("/");
    let path = raw_path.split('?').next().unwrap_or("/").to_string();
    let body_bytes = &buf[header_end + 4..];
    let body = String::from_utf8_lossy(body_bytes).into_owned();
    Some(ParsedRequest { method, path, body })
}

fn read_http_request(stream: &mut TcpStream) -> Option<ParsedRequest> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
    let mut buf = Vec::with_capacity(4096);
    let mut chunk = [0u8; 4096];
    let mut header_end: Option<usize> = None;
    let mut content_len: usize = 0;

    loop {
        let n = match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => n,
            Err(_) => return None,
        };
        if buf.len() + n > 98304 {
            return None;
        }
        buf.extend_from_slice(&chunk[..n]);

        if header_end.is_none() {
            if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                header_end = Some(pos);
                let header_str = String::from_utf8_lossy(&buf[..pos]);
                for line in header_str.lines().skip(1) {
                    if let Some((k, v)) = line.split_once(':') {
                        if k.trim().eq_ignore_ascii_case("content-length") {
                            content_len = v.trim().parse::<usize>().unwrap_or(0).min(65536);
                        }
                    }
                }
            }
        }

        if let Some(pos) = header_end {
            if buf.len() >= pos + 4 + content_len {
                break;
            }
        }
    }

    parse_http_request_bytes(&buf)
}

fn handle_events_stream(mut stream: TcpStream, state: &Arc<ServerState>) {
    let _guard = StreamGuard::enter(state);
    state.seen_client.store(true, Ordering::Relaxed);
    state.last_ping_ms.store(now_ms(), Ordering::Relaxed);

    let _ = stream.set_write_timeout(Some(Duration::from_secs(3)));
    let hdr = b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\nCache-Control: no-cache, no-store\r\nConnection: close\r\n\r\nretry: 1000\n: connected\n\n";
    if stream.write_all(hdr).is_err() || stream.flush().is_err() {
        return;
    }

    while state.running.load(Ordering::Relaxed) {
        for _ in 0..10 {
            if !state.running.load(Ordering::Relaxed) {
                return;
            }
            thread::sleep(Duration::from_millis(200));
        }
        if stream.write_all(b": ping\n\n").is_err() || stream.flush().is_err() {
            return;
        }
        state.last_ping_ms.store(now_ms(), Ordering::Relaxed);
    }
}

fn handle_client(mut stream: TcpStream, state: &Arc<ServerState>) {
    // On Windows Winsock, accepted sockets inherit nonblocking mode from a nonblocking listener.
    // Force blocking mode with clean timeouts so large assets and slow reads never drop with WouldBlock.
    let _ = stream.set_nonblocking(false);
    let _ = stream.set_nodelay(true);
    let _ = stream.set_write_timeout(Some(Duration::from_secs(5)));

    let Some(req) = read_http_request(&mut stream) else {
        return;
    };

    let method = req.method.as_str();
    let path = req.path.as_str();
    let head_only = method == "HEAD";

    state.last_ping_ms.store(now_ms(), Ordering::Relaxed);

    match (method, path) {
        ("GET", "/api/rust/events") => {
            handle_events_stream(stream, state);
        }
        ("GET" | "HEAD", "/api/rust/heartbeat") => {
            state.seen_client.store(true, Ordering::Relaxed);
            write_http(&mut stream, "200 OK", "application/json", b"{\"ok\":true}", head_only);
        }
        ("POST", "/api/rust/close") => {
            // Ignored for hard shutdown so page navigation and reloads never kill the server;
            // window close is detected reliably when active SSE streams drop to zero.
            write_http(&mut stream, "200 OK", "application/json", b"{\"ok\":true}", false);
        }
        ("GET" | "HEAD", "/api/rust/health") => {
            let json = br#"{"app":"PK Khmer Type","backend":"pk-khmer-desktop-rust","version":"2.4.0","lessons":276}"#;
            write_http(&mut stream, "200 OK", "application/json", json, head_only);
        }
        ("POST", "/api/rust/normalize") => {
            let normalized = normalize_input(&req.body);
            let json = format!("{{\"normalized\":\"{}\"}}", json_escape(&normalized));
            write_http(&mut stream, "200 OK", "application/json", json.as_bytes(), false);
        }
        ("POST", "/api/rust/units") => {
            let units = split_into_typing_units(&req.body, "nida");
            let items: Vec<String> = units.iter().map(|u| format!("\"{}\"", json_escape(u))).collect();
            let json = format!("{{\"units\":[{}]}}", items.join(","));
            write_http(&mut stream, "200 OK", "application/json", json.as_bytes(), false);
        }
        ("GET" | "HEAD", _) => {
            if let Some((mime, bytes)) = resolve_asset(path) {
                if mime.starts_with("text/html") {
                    state.seen_client.store(true, Ordering::Relaxed);
                    let injected = inject_desktop_html(bytes);
                    write_http(&mut stream, "200 OK", mime, &injected, head_only);
                } else {
                    write_http(&mut stream, "200 OK", mime, bytes, head_only);
                }
            } else if let Some((_, bytes)) = lookup_asset("/404.html") {
                let injected = inject_desktop_html(bytes);
                write_http(
                    &mut stream,
                    "404 Not Found",
                    "text/html; charset=utf-8",
                    &injected,
                    head_only,
                );
            } else {
                write_http(&mut stream, "404 Not Found", "text/plain; charset=utf-8", b"Not Found", head_only);
            }
        }
        _ => {
            write_http(&mut stream, "404 Not Found", "text/plain; charset=utf-8", b"Not Found", head_only);
        }
    }
}

fn should_shutdown(seen_client: bool, active_streams: usize, elapsed_since_ping_ms: u64) -> bool {
    if active_streams > 0 {
        return false;
    }
    if seen_client {
        elapsed_since_ping_ms > 10_000
    } else {
        elapsed_since_ping_ms > 45_000
    }
}

fn main() {
    if std::env::args().any(|a| a == "--check") {
        let units = split_into_typing_units("កុំទោះ", "nida");
        let assets_ok = resolve_asset("/").is_some()
            && resolve_asset("/rei.html").is_some()
            && resolve_asset("/favicon.ico").is_some()
            && resolve_asset("/icon-48.png").is_some()
            && resolve_asset("/welcome.html").is_some();
        if units == ["ក", "ុំ", "ទ", "ោះ"] && assets_ok {
            std::process::exit(0);
        }
        std::process::exit(1);
    }

    // If an instance of PK Khmer Type is already serving on the primary port, reuse it so
    // localStorage data stays on one origin and no duplicate dead port opens.
    if is_existing_server_alive(DESKTOP_PORT) {
        let app_url = format!("http://127.0.0.1:{DESKTOP_PORT}/");
        let _ = spawn_desktop_window(&app_url);
        return;
    }

    let listener = bind_desktop_listener(DESKTOP_PORT);
    let port = listener.local_addr().expect("failed to get port").port();
    let _ = listener.set_nonblocking(true);

    let start_time = now_ms();
    let state = Arc::new(ServerState {
        running: AtomicBool::new(true),
        seen_client: AtomicBool::new(false),
        last_ping_ms: AtomicU64::new(start_time),
        active_streams: AtomicUsize::new(0),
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
    let mut child_opt = spawn_desktop_window(&app_url);

    loop {
        if !state.running.load(Ordering::Relaxed) {
            break;
        }
        let now = now_ms();
        let elapsed_since_ping = now.saturating_sub(state.last_ping_ms.load(Ordering::Relaxed));
        let active_streams = state.active_streams.load(Ordering::Acquire);
        let seen = state.seen_client.load(Ordering::Relaxed);

        if should_shutdown(seen, active_streams, elapsed_since_ping) {
            break;
        }

        if let Some(ref mut child) = child_opt {
            let _ = child.try_wait();
        }
        thread::sleep(Duration::from_millis(150));
    }

    state.running.store(false, Ordering::Relaxed);
    let _ = server_thread.join();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn desktop_html_injection_adds_favicon_and_sse_lifecycle() {
        let sample = b"<!DOCTYPE html><html><head><title>Test</title></head><body><h1>Hi</h1></body></html>";
        let out = String::from_utf8(inject_desktop_html(sample)).unwrap();
        assert!(out.contains("/favicon.ico?v=240"));
        assert!(out.contains("/icon-192.png?v=240"));
        assert!(out.contains("/api/rust/events"));
        assert!(out.contains("serviceWorker"));
    }

    #[test]
    fn desktop_assets_resolve_subpages_and_icons() {
        assert!(resolve_asset("/").is_some());
        assert!(resolve_asset("/rei.html").is_some());
        assert!(resolve_asset("/welcome.html").is_some());
        assert!(resolve_asset("/dashboard.html").is_some());
        assert!(resolve_asset("/launch/").is_some());
        assert!(resolve_asset("/Documents/").is_some());
        assert!(resolve_asset("/favicon.ico").is_some());
        assert!(resolve_asset("/icon-192.png").is_some());
    }

    #[test]
    fn active_sse_stream_never_triggers_shutdown() {
        assert!(!should_shutdown(true, 1, 900_000));
        assert!(!should_shutdown(true, 0, 5_000));
        assert!(should_shutdown(true, 0, 10_001));
        assert!(!should_shutdown(false, 0, 20_000));
        assert!(should_shutdown(false, 0, 45_001));
    }
}
