#[path = "src/icon_ids.rs"]
mod icon_ids;

fn main() {
    let mut windows = tauri_build::WindowsAttributes::new();
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        for &(skin, id) in icon_ids::SKINS {
            if id != icon_ids::APP_ICON {
                let file = format!("icons/windows/{skin}.ico");
                println!("cargo:rerun-if-changed={file}");
                windows = windows.append_rc_content(format!(r#"{id} ICON "{file}""#));
            }
        }
    }
    tauri_build::try_build(tauri_build::Attributes::new().windows_attributes(windows)).expect("tauri-build");
}
