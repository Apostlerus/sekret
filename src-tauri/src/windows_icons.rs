use crate::icon_ids::{DEFAULT_ICON, SKINS};
use std::ffi::OsString;
use std::os::windows::ffi::OsStringExt;
use std::path::{Path, PathBuf};
use windows::core::{Interface, GUID, HSTRING, PCWSTR};
use windows::Win32::Foundation::{LPARAM, WPARAM};
use windows::Win32::System::Com::{CoCreateInstance, CoTaskMemFree, IPersistFile, CLSCTX_INPROC_SERVER, STGM_READ};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Shell::{
    FOLDERID_Programs, FOLDERID_UserPinned, IShellLinkW, SHChangeNotify, SHGetKnownFolderPath, ShellLink,
    KF_FLAG_DEFAULT, SHCNE_UPDATEITEM, SHCNF_PATHW,
};
use windows::Win32::UI::WindowsAndMessaging::{LoadIconW, SendMessageW, ICON_BIG, WM_SETICON};

fn resource(skin: &str) -> u16 {
    SKINS.iter().find(|(name, _)| *name == skin).map_or(DEFAULT_ICON, |&(_, id)| id)
}

// Tauri меняет только ICON_SMALL в заголовке. Для панели задач и Alt+Tab нужен ещё ICON_BIG.
pub fn set_large(hwnd: windows::Win32::Foundation::HWND, skin: &str) -> windows::core::Result<()> {
    unsafe {
        // LoadIconW возвращает разделяемый значок из ресурсов этого EXE. Освобождает его Windows.
        let module = GetModuleHandleW(None)?;
        let icon = LoadIconW(Some(module.into()), PCWSTR(resource(skin) as *const u16))?;
        SendMessageW(hwnd, WM_SETICON, Some(WPARAM(ICON_BIG as usize)), Some(LPARAM(icon.0 as isize)));
    }
    Ok(())
}

fn known_folder(id: &GUID) -> windows::core::Result<PathBuf> {
    unsafe {
        let path = SHGetKnownFolderPath(id, KF_FLAG_DEFAULT, None)?;
        let folder = PathBuf::from(OsString::from_wide(path.as_wide()));
        CoTaskMemFree(Some(path.0.cast()));
        Ok(folder)
    }
}

fn path_from_buffer(buf: &[u16]) -> PathBuf {
    let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    OsString::from_wide(&buf[..end]).into()
}

// Работаем в потоке окна, где WebView2 уже инициализировал COM.
fn update_link(path: &Path, exe: &Path, id: u16) -> windows::core::Result<()> {
    if !path.is_file() {
        return Ok(());
    }
    let path = HSTRING::from(path);
    let mut buf = [0u16; 1024];
    unsafe {
        let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        let file: IPersistFile = link.cast()?;
        file.Load(&path, STGM_READ)?;
        link.GetPath(&mut buf, std::ptr::null_mut(), 0)?;
        // Копия из другой папки (в том числе cargo tauri dev) не трогает ярлыки установленной версии.
        if path_from_buffer(&buf) != exe {
            return Ok(());
        }
        // Отрицательный индекс указывает на постоянный номер ресурса, а не на его место в списке.
        let index = -i32::from(id);
        let mut current = 0;
        link.GetIconLocation(&mut buf, &mut current)?;
        if current == index && path_from_buffer(&buf) == exe {
            return Ok(());
        }
        link.SetIconLocation(&HSTRING::from(exe), index)?;
        file.Save(&path, true)?;
        SHChangeNotify(SHCNE_UPDATEITEM, SHCNF_PATHW, Some(path.as_ptr().cast()), None);
    }
    Ok(())
}

pub fn update_shortcuts(skin: &str) {
    let Ok(exe) = std::env::current_exe() else { return };
    for (folder, name) in [
        (FOLDERID_Programs, "Sekret.lnk"),
        (FOLDERID_UserPinned, r"TaskBar\Sekret.lnk"),
    ] {
        if let Ok(dir) = known_folder(&folder) {
            if let Err(err) = update_link(&dir.join(name), &exe, resource(skin)) {
                eprintln!("Не удалось обновить значок {name}: {err}");
            }
        }
    }
}
