use dpi::PhysicalPosition;
use std::sync::Mutex;
use tauri::{Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder, WindowEvent};

#[derive(Clone, serde::Serialize, serde::Deserialize)]
struct WidgetState {
    icon: String,
    running: bool,
    time: String,
    mission: String,
}

struct AppSharedState {
    widget_state: Mutex<Option<WidgetState>>,
    focus_end_ms: Mutex<Option<i64>>,
    breathe_session_end_ms: Mutex<Option<i64>>,
    mission_name: Mutex<String>,
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_millis() as i64
}

fn fmt_time(total_secs: i64) -> String {
    format!("{:02}:{:02}", total_secs / 60, total_secs % 60)
}

#[tauri::command]
fn get_widget_state(state: State<AppSharedState>, app: tauri::AppHandle) -> Option<WidgetState> {
    let now = now_ms();
    let focus_end = *state.focus_end_ms.lock().unwrap();
    let breathe_end = *state.breathe_session_end_ms.lock().unwrap();
    let mission = state.mission_name.lock().unwrap().clone();

    let mut focus_expired = false;
    let mut breathe_expired = false;

    let result = if let Some(end) = focus_end {
        if now >= end {
            focus_expired = true;
            Some(WidgetState {
                icon: "\u{23f0}".into(),
                running: false,
                time: "00:00".into(),
                mission,
            })
        } else {
            Some(WidgetState {
                icon: "\u{23f8}".into(),
                running: true,
                time: fmt_time((end - now) / 1000),
                mission,
            })
        }
    } else if let Some(end) = breathe_end {
        if now >= end {
            breathe_expired = true;
            Some(WidgetState {
                icon: "\u{1fab1}".into(),
                running: false,
                time: "00:00".into(),
                mission,
            })
        } else {
            Some(WidgetState {
                icon: "\u{1fab1}".into(),
                running: true,
                time: fmt_time((end - now) / 1000),
                mission,
            })
        }
    } else {
        state.widget_state.lock().unwrap().clone()
    };

    if focus_expired {
        *state.focus_end_ms.lock().unwrap() = None;
        let _ = app.emit("focus-timer-complete", ());
    }
    if breathe_expired {
        *state.breathe_session_end_ms.lock().unwrap() = None;
        let _ = app.emit("breathe-session-complete", ());
    }

    result
}

#[tauri::command]
fn set_widget_state(state: State<AppSharedState>, data: WidgetState) {
    *state.widget_state.lock().unwrap() = Some(data);
}

#[tauri::command]
fn set_focus_timer(state: State<AppSharedState>, end_time_ms: i64) {
    *state.focus_end_ms.lock().unwrap() = Some(end_time_ms);
}

#[tauri::command]
fn clear_focus_timer(state: State<AppSharedState>) {
    *state.focus_end_ms.lock().unwrap() = None;
}

#[tauri::command]
fn set_breathe_session_timer(state: State<AppSharedState>, end_time_ms: i64) {
    *state.breathe_session_end_ms.lock().unwrap() = Some(end_time_ms);
}

#[tauri::command]
fn clear_breathe_session_timer(state: State<AppSharedState>) {
    *state.breathe_session_end_ms.lock().unwrap() = None;
}

#[tauri::command]
fn set_mission_name(state: State<AppSharedState>, name: String) {
    *state.mission_name.lock().unwrap() = name;
}

fn position_widget_on_monitor(app: &tauri::AppHandle) -> Result<(), String> {
    let widget = app.get_webview_window("widget").ok_or("widget not found")?;

    let monitor = if let Some(main) = app.get_webview_window("main") {
        if let Ok(Some(m)) = main.current_monitor() {
            m
        } else {
            widget
                .primary_monitor()
                .map_err(|e| e.to_string())?
                .ok_or("no primary monitor")?
        }
    } else {
        widget
            .primary_monitor()
            .map_err(|e| e.to_string())?
            .ok_or("no primary monitor")?
    };

    let scale = monitor.scale_factor();
    let screen_w = monitor.size().width as f64;
    let screen_h = monitor.size().height as f64;
    let monitor_pos = monitor.position();
    let margin = 16.0 * scale;
    let x = monitor_pos.x as i32 + (screen_w - 280.0 * scale - margin) as i32;
    let y = monitor_pos.y as i32 + (screen_h - 44.0 * scale - margin - 40.0) as i32;
    let _ = widget.set_position(tauri::Position::Physical(PhysicalPosition::new(x, y)));

    Ok(())
}

#[tauri::command]
fn show_widget(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(m) = app.get_webview_window("main") {
        let _ = m.hide();
    }
    if let Some(w) = app.get_webview_window("widget") {
        position_widget_on_monitor(&app)?;
        w.show().map_err(|e| e.to_string())?;
        w.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn sync_widget_position(app: tauri::AppHandle) -> Result<(), String> {
    position_widget_on_monitor(&app)
}

#[tauri::command]
fn hide_widget(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("widget") {
        let _ = w.hide();
    }
    if let Some(m) = app.get_webview_window("main") {
        m.show().map_err(|e| e.to_string())?;
        m.set_focus().map_err(|e| e.to_string())?;
    }
    let _ = app.emit("main-window-restored", ());
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .manage(AppSharedState {
            widget_state: Mutex::new(None),
            focus_end_ms: Mutex::new(None),
            breathe_session_end_ms: Mutex::new(None),
            mission_name: Mutex::new(String::new()),
        })
        .setup(|app| {
            let _main_window =
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                    .title("Nolith \u{2014} Focus & Recharge")
                    .inner_size(1200.0, 820.0)
                    .min_inner_size(900.0, 600.0)
                    .resizable(true)
                    .center()
                    .build()
                    .expect("failed to create main window");

            let _widget_window =
                WebviewWindowBuilder::new(app, "widget", WebviewUrl::App("index.html?w=1".into()))
                    .title("Nolith Widget")
                    .inner_size(280.0, 44.0)
                    .resizable(false)
                    .decorations(false)
                    .always_on_top(true)
                    .visible_on_all_workspaces(true)
                    .visible(false)
                    .skip_taskbar(true)
                    .build()
                    .expect("failed to create widget window");

            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                if window.label() == "widget" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
            WindowEvent::Focused(true) => {
                if window.label() == "main" {
                    let app = window.app_handle();
                    let _ = position_widget_on_monitor(&app);
                }
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            get_widget_state,
            set_widget_state,
            set_focus_timer,
            clear_focus_timer,
            set_breathe_session_timer,
            clear_breathe_session_timer,
            set_mission_name,
            show_widget,
            hide_widget,
            sync_widget_position
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
