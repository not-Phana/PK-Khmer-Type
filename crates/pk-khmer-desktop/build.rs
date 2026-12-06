use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

fn mime_for(path: &Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase().as_str() {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" => "application/javascript; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "ico" => "image/x-icon",
        "woff2" => "font/woff2",
        _ => "application/octet-stream",
    }
}

fn should_skip(rel_slash: &str) -> bool {
    if rel_slash.starts_with("assets/branding/")
        || rel_slash.starts_with("assets/pk-canva-")
        || rel_slash.starts_with("assets/pk-khmer-type-")
        || rel_slash.starts_with("rei/assets/")
        || rel_slash.starts_with("Documents/pk-khmer-type-")
        || rel_slash.ends_with(".py")
        || rel_slash.ends_with(".ts")
        || rel_slash.ends_with(".md")
    {
        return true;
    }
    if rel_slash.starts_with("Documents/") && rel_slash.ends_with(".png") {
        return true;
    }
    false
}

fn collect_dir(repo_root: &Path, dir: &Path, out: &mut Vec<(String, PathBuf, &'static str)>) {
    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };
    let mut paths: Vec<PathBuf> = entries.filter_map(|e| e.ok().map(|x| x.path())).collect();
    paths.sort();
    for path in paths {
        if path.is_dir() {
            collect_dir(repo_root, &path, out);
        } else if path.is_file() {
            if let Ok(rel) = path.strip_prefix(repo_root) {
                let rel_slash = rel.to_string_lossy().replace('\\', "/");
                if !should_skip(&rel_slash) {
                    out.push((format!("/{rel_slash}"), path.clone(), mime_for(&path)));
                }
            }
        }
    }
}

fn build_embedded_assets(repo_root: &Path, out_dir: &Path) {
    let mut files: Vec<(String, PathBuf, &'static str)> = Vec::new();
    let dist_dir = repo_root.join("dist");
    let asset_root = if dist_dir.join("index.html").is_file() && dist_dir.join("js").join("app.js").is_file() {
        dist_dir.as_path()
    } else {
        repo_root
    };

    let root_files = [
        "index.html",
        "rei.html",
        "welcome.html",
        "dashboard.html",
        "404.html",
        "motion-graphic.html",
        "logo.svg",
        "rei-logo.svg",
        "manifest.json",
        "icon-16.png",
        "icon-32.png",
        "icon-48.png",
        "icon-180.png",
        "icon-192.png",
        "icon-512.png",
    ];
    for name in root_files {
        let p = asset_root.join(name);
        if p.is_file() {
            files.push((format!("/{name}"), p.clone(), mime_for(&p)));
        }
    }

    for sub in ["css", "js", "data", "rei", "launch", "Documents", "assets"] {
        let dir = asset_root.join(sub);
        if dir.is_dir() {
            collect_dir(asset_root, &dir, &mut files);
        }
    }

    let mut code = String::from("pub fn lookup_asset(path: &str) -> Option<(&'static str, &'static [u8])> {\n    match path {\n");
    for (route, full_path, mime) in &files {
        let full_escaped = full_path.to_string_lossy().replace('\\', "/");
        println!("cargo:rerun-if-changed={}", full_escaped);
        code.push_str(&format!(
            "        {route:?} => Some(({mime:?}, include_bytes!({full_escaped:?}))),\n"
        ));
    }
    code.push_str("        _ => None,\n    }\n}\n");

    let dest = out_dir.join("embedded_assets.rs");
    fs::write(dest, code).expect("failed to write embedded_assets.rs");
}

fn main() {
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let repo_root = manifest_dir.parent().unwrap().parent().unwrap();
    let out_dir = PathBuf::from(env::var("OUT_DIR").unwrap());

    build_embedded_assets(repo_root, &out_dir);

    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }

    let ico_path = repo_root.join("assets").join("pk-khmer-type.ico");
    println!("cargo:rerun-if-changed={}", ico_path.display());

    let rc_path = out_dir.join("app.rc");
    let obj_path = out_dir.join("app_res.o");

    let ico_escaped = ico_path.display().to_string().replace('\\', "/");
    let rc = format!(
        r#"1 ICON "{ico_escaped}"
1 VERSIONINFO
FILEVERSION 2,4,0,0
PRODUCTVERSION 2,4,0,0
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "040904E4"
    BEGIN
      VALUE "CompanyName", "Phanna Kurosaki"
      VALUE "FileDescription", "PK Khmer Type Studio Pro"
      VALUE "FileVersion", "2.4.0"
      VALUE "InternalName", "pk-khmer-type"
      VALUE "OriginalFilename", "PK Khmer Type.exe"
      VALUE "ProductName", "PK Khmer Type"
      VALUE "ProductVersion", "2.4.0"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x409, 1252
  END
END
"#
    );

    fs::write(&rc_path, rc).expect("failed to write app.rc");
    let status = Command::new("windres")
        .arg(&rc_path)
        .arg(&obj_path)
        .status();

    if let Ok(s) = status {
        if s.success() {
            println!("cargo:rustc-link-arg-bin=pk-khmer-type={}", obj_path.display());
        }
    }
}
