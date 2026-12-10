// Pull in the native libraries linked by the application's build script.
extern crate pfdsl_desktop;

#[path = "../src/pdf.rs"]
mod pdf;

fn main() -> Result<(), String> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() != 4 {
        return Err(
            "Usage: native-pdf <svg-path> <width-css-px> <height-css-px> <pdf-path>".into(),
        );
    }
    let svg = std::fs::read_to_string(&args[0]).map_err(|e| e.to_string())?;
    let dimension = |value: &str| value.parse::<f64>().map_err(|e| e.to_string());
    let (width, height) = (dimension(&args[1])?, dimension(&args[2])?);
    let export = std::thread::spawn(move || {
        tauri::async_runtime::block_on(pdf::export_pdf(svg, width, height))
    });
    #[cfg(target_os = "macos")]
    while !export.is_finished() {
        // WebKit schedules its rendering and completion on the main thread.
        #[link(name = "CoreFoundation", kind = "framework")]
        extern "C" {
            static kCFRunLoopDefaultMode: *const std::ffi::c_void;
            fn CFRunLoopRunInMode(mode: *const std::ffi::c_void, seconds: f64, once: u8) -> i32;
        }
        unsafe { CFRunLoopRunInMode(kCFRunLoopDefaultMode, 0.02, 1) };
    }
    let bytes = export.join().map_err(|_| "PDF export thread panicked")??;
    std::fs::write(&args[3], bytes).map_err(|e| e.to_string())
}
