use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

static APP_EXE_BYTES: &[u8] = include_bytes!("../../../target/release/pk-khmer-type.exe");
static ICON_ICO_BYTES: &[u8] = include_bytes!("../../../assets/pk-khmer-type.ico");

fn install_dir() -> PathBuf {
    let local_app_data = env::var("LOCALAPPDATA").unwrap_or_else(|_| ".".to_string());
    PathBuf::from(local_app_data).join("Programs").join("PK Khmer Type")
}

fn start_menu_shortcut_path() -> PathBuf {
    let app_data = env::var("APPDATA").unwrap_or_else(|_| ".".to_string());
    PathBuf::from(app_data)
        .join("Microsoft")
        .join("Windows")
        .join("Start Menu")
        .join("Programs")
        .join("PK Khmer Type.lnk")
}

fn desktop_shortcut_path() -> PathBuf {
    let profile = env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string());
    PathBuf::from(profile).join("Desktop").join("PK Khmer Type.lnk")
}

fn create_shortcut(lnk_path: &Path, target_exe: &Path, work_dir: &Path, ico_path: &Path) {
    let ps_script = format!(
        "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('{}'); $s.TargetPath = '{}'; $s.WorkingDirectory = '{}'; $s.IconLocation = '{},0'; $s.Description = 'PK Khmer Type Studio Pro'; $s.Save()",
        lnk_path.display().to_string().replace('\'', "''"),
        target_exe.display().to_string().replace('\'', "''"),
        work_dir.display().to_string().replace('\'', "''"),
        ico_path.display().to_string().replace('\'', "''")
    );
    let _ = Command::new("powershell")
        .args(["-NoProfile", "-Command", &ps_script])
        .status();
}

fn register_uninstall_entry(dir: &Path, target_exe: &Path, uninstaller_exe: &Path, exe_size_kb: u64) {
    let key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\PKKhmerType";
    let _ = Command::new("reg").args(["add", key, "/v", "DisplayName", "/t", "REG_SZ", "/d", "PK Khmer Type", "/f"]).status();
    let _ = Command::new("reg").args(["add", key, "/v", "DisplayVersion", "/t", "REG_SZ", "/d", "2.4.0-rust", "/f"]).status();
    let _ = Command::new("reg").args(["add", key, "/v", "Publisher", "/t", "REG_SZ", "/d", "Phanna Kurosaki", "/f"]).status();
    let _ = Command::new("reg").args(["add", key, "/v", "DisplayIcon", "/t", "REG_SZ", "/d", &target_exe.display().to_string(), "/f"]).status();
    let _ = Command::new("reg").args(["add", key, "/v", "InstallLocation", "/t", "REG_SZ", "/d", &dir.display().to_string(), "/f"]).status();
    let _ = Command::new("reg").args(["add", key, "/v", "UninstallString", "/t", "REG_SZ", "/d", &format!("\"{}\" --uninstall", uninstaller_exe.display()), "/f"]).status();
    let _ = Command::new("reg").args(["add", key, "/v", "QuietUninstallString", "/t", "REG_SZ", "/d", &format!("\"{}\" --uninstall /S", uninstaller_exe.display()), "/f"]).status();
    let _ = Command::new("reg").args(["add", key, "/v", "EstimatedSize", "/t", "REG_DWORD", "/d", &exe_size_kb.to_string(), "/f"]).status();
}

fn do_uninstall() {
    let dir = install_dir();
    let _ = fs::remove_file(start_menu_shortcut_path());
    let _ = fs::remove_file(desktop_shortcut_path());
    let _ = Command::new("reg")
        .args(["delete", r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\PKKhmerType", "/f"])
        .status();
    if dir.exists() {
        let _ = fs::remove_file(dir.join("PK Khmer Type.exe"));
        let _ = fs::remove_file(dir.join("pk-khmer-type.ico"));
    }
    println!("Uninstalled PK Khmer Type cleanly.");
}

fn main() {
    let args: Vec<String> = env::args().collect();
    if args.iter().any(|a| a == "--uninstall") {
        do_uninstall();
        return;
    }

    let silent = args.iter().any(|a| a.eq_ignore_ascii_case("/S") || a == "--silent");
    let dir = install_dir();
    fs::create_dir_all(&dir).expect("failed to create install directory");

    let target_exe = dir.join("PK Khmer Type.exe");
    let ico_path = dir.join("pk-khmer-type.ico");
    let uninstaller_exe = dir.join("Uninstall.exe");

    fs::write(&target_exe, APP_EXE_BYTES).expect("failed to write PK Khmer Type.exe");
    fs::write(&ico_path, ICON_ICO_BYTES).expect("failed to write pk-khmer-type.ico");
    if let Ok(self_exe) = env::current_exe() {
        let _ = fs::copy(self_exe, &uninstaller_exe);
    }

    create_shortcut(&start_menu_shortcut_path(), &target_exe, &dir, &ico_path);
    create_shortcut(&desktop_shortcut_path(), &target_exe, &dir, &ico_path);
    register_uninstall_entry(&dir, &target_exe, &uninstaller_exe, (APP_EXE_BYTES.len() as u64) / 1024);

    if !silent {
        println!("Installed PK Khmer Type (Rust v2.4.0) to {}", dir.display());
        let _ = Command::new(&target_exe).spawn();
    }
}
