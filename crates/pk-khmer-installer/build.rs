use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::Command;

fn main() {
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let repo_root = manifest_dir.parent().unwrap().parent().unwrap();
    let ico_path = repo_root.join("assets").join("pk-khmer-type.ico");
    println!("cargo:rerun-if-changed={}", ico_path.display());

    let out_dir = PathBuf::from(env::var("OUT_DIR").unwrap());
    let rc_path = out_dir.join("installer.rc");
    let obj_path = out_dir.join("installer_res.o");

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
      VALUE "FileDescription", "PK Khmer Type Installer"
      VALUE "FileVersion", "2.4.0"
      VALUE "InternalName", "PK-Khmer-Type-Setup"
      VALUE "OriginalFilename", "PK-Khmer-Type-Setup.exe"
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

    fs::write(&rc_path, rc).expect("failed to write installer.rc");
    let status = Command::new("windres")
        .arg(&rc_path)
        .arg(&obj_path)
        .status();

    if let Ok(s) = status {
        if s.success() {
            println!("cargo:rustc-link-arg-bin=PK-Khmer-Type-Setup={}", obj_path.display());
        }
    }
}
