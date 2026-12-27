# -*- coding: utf-8 -*-
"""Chester Download Manager - masaüstü uygulaması.

Flask sunucusunu arka planda çalıştırır, arayüzü pywebview (Edge WebView2)
penceresinde açar. Pencere kapatıldığında sistem tepsisine küçülerek arka
planda çalışmaya devam eder.
"""
from __future__ import annotations

import json
import os
import sys
import threading
import time
import traceback
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path

WINDOW_TITLE = "Chester Download Manager"
TEST_MODE = os.environ.get("CROW_TEST") == "1" or os.environ.get("INDIRICI_TEST") == "1"
START_IN_TRAY = "--tray" in sys.argv[1:]


def resource_root() -> Path:
    if getattr(sys, "frozen", False):
        return Path(getattr(sys, "_MEIPASS", Path(sys.executable).resolve().parent))
    return Path(__file__).resolve().parent


def data_dir() -> Path:
    if getattr(sys, "frozen", False):
        appdata = Path(os.environ.get("APPDATA") or (Path.home() / "AppData" / "Roaming"))
        target = appdata / "ChesterDownloadManager"
        try:
            target.mkdir(parents=True, exist_ok=True)
            return target
        except Exception:
            pass
    return Path(__file__).resolve().parent


def log_path() -> Path:
    return data_dir() / "chester-hata.log"


def port_file_path() -> Path:
    return data_dir() / "port.txt"


def log_exception() -> None:
    try:
        with log_path().open("a", encoding="utf-8") as handle:
            handle.write(time.strftime("[%Y-%m-%d %H:%M:%S]\n"))
            handle.write(traceback.format_exc())
            handle.write("\n")
    except Exception:
        pass


def show_error(message: str) -> None:
    try:
        import ctypes

        ctypes.windll.user32.MessageBoxW(None, message, WINDOW_TITLE, 0x10)
    except Exception:
        print(message)


def register_protocol_handler() -> None:
    """Windows'ta chester:// protokolünü HKCU altına kaydeder (yönetici gerekmez)."""
    if sys.platform != "win32" or TEST_MODE:
        return
    try:
        import winreg

        if getattr(sys, "frozen", False):
            cmd = f'"{Path(sys.executable).resolve()}" --open "%1"'
        else:
            pythonw = Path(sys.executable).with_name("pythonw.exe")
            runner = pythonw if pythonw.is_file() else Path(sys.executable).resolve()
            cmd = f'"{runner}" "{Path(__file__).resolve()}" --open "%1"'

        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r"Software\Classes\chester") as key:
            winreg.SetValueEx(key, "", 0, winreg.REG_SZ, "URL:Chester Download Manager")
            winreg.SetValueEx(key, "URL Protocol", 0, winreg.REG_SZ, "")
        with winreg.CreateKey(
            winreg.HKEY_CURRENT_USER, r"Software\Classes\chester\shell\open\command"
        ) as key:
            winreg.SetValueEx(key, "", 0, winreg.REG_SZ, cmd)
    except Exception:
        pass


def parse_protocol_arg() -> dict | None:
    """Komut satırında chester://... argümanı varsa ayrıştırır."""
    for arg in sys.argv[1:]:
        if arg.lower().startswith("chester://"):
            parsed = urllib.parse.urlparse(arg)
            qs = urllib.parse.parse_qs(parsed.query)
            target_url = (qs.get("url") or [""])[0].strip()
            referer = (qs.get("referer") or [""])[0].strip()
            title = (qs.get("title") or [""])[0].strip()
            source = (qs.get("source") or ["protocol"])[0].strip()
            return {
                "host": (parsed.netloc or "").lower(),
                "url": target_url,
                "referer": referer,
                "title": title,
                "source": source,
                "open_modal": True,
            }
    return None


def serve(app, port: int) -> None:
    app.run(host="127.0.0.1", port=port, debug=False, threaded=True, use_reloader=False)


def _known_ports(default_port: int) -> list[int]:
    ports = [default_port]
    try:
        saved = int(port_file_path().read_text(encoding="utf-8").strip())
        if 1024 <= saved <= 65535 and saved not in ports:
            ports.append(saved)
    except Exception:
        pass
    return ports


def try_focus_existing(default_port: int, protocol_payload: dict | None = None) -> bool:
    """Zaten canlı bir Chester örneği varsa öne getirir (varsa linki iletir) ve True döndürür."""
    for port in _known_ports(default_port):
        try:
            if protocol_payload and protocol_payload.get("url"):
                req = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/incoming",
                    data=json.dumps(protocol_payload).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=1.0) as resp:
                    if resp.status == 200:
                        return True
            req = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/focus",
                data=b"{}",
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=0.9) as resp:
                if resp.status != 200:
                    continue
                body = json.loads(resp.read().decode("utf-8", errors="replace") or "{}")
                if body.get("has_window"):
                    return True
        except Exception:
            continue
    return False


def wait_for_server(url: str, timeout: float = 25.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url + "/api/status", timeout=1.5) as response:
                if response.status == 200:
                    return True
        except Exception:
            time.sleep(0.15)
    return False


def keep_alive(url: str) -> None:
    """Pencere açılamazsa tarayıcıya düş ve sunucuyu ayakta tut."""
    webbrowser.open(url)
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass


def _win32_force_foreground(hwnd: int) -> None:
    """Windows odak kilidini (Chrome vb. öndeyken) güvenle aşarak pencereyi öne getirir."""
    if sys.platform != "win32" or not hwnd:
        return
    try:
        import ctypes

        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32
        SW_RESTORE = 9
        SW_SHOW = 5
        if user32.IsIconic(hwnd):
            user32.ShowWindow(hwnd, SW_RESTORE)
        else:
            user32.ShowWindow(hwnd, SW_SHOW)

        fg_hwnd = user32.GetForegroundWindow()
        cur_tid = kernel32.GetCurrentThreadId()
        fg_tid = user32.GetWindowThreadProcessId(fg_hwnd, None) if fg_hwnd else 0

        attached = False
        if fg_tid and fg_tid != cur_tid:
            attached = bool(user32.AttachThreadInput(fg_tid, cur_tid, True))
        try:
            user32.BringWindowToTop(hwnd)
            user32.SetForegroundWindow(hwnd)
            user32.SetFocus(hwnd)
        finally:
            if attached:
                user32.AttachThreadInput(fg_tid, cur_tid, False)
    except Exception:
        pass


def main() -> None:
    default_port = int(os.environ.get("PORT", "8765"))
    protocol_payload = parse_protocol_arg()
    start_hidden = START_IN_TRAY and not protocol_payload

    if not TEST_MODE and not start_hidden and try_focus_existing(default_port, protocol_payload):
        return
    if not TEST_MODE and start_hidden and try_focus_existing(default_port):
        # Zaten arka planda çalışıyorsa ikinci örnek açma
        return

    register_protocol_handler()

    try:
        import app as app_module
        from app import app, pick_port
    except Exception:
        log_exception()
        show_error(
            "Uygulama modülleri yüklenemedi. Uygulamayı yeniden kurmayı dene.\n\n"
            "Ayrıntı: crow-hata.log"
        )
        return

    port = pick_port(default_port)
    url = f"http://127.0.0.1:{port}"
    try:
        port_file_path().write_text(str(port), encoding="utf-8")
    except Exception:
        pass

    threading.Thread(target=serve, args=(app, port), daemon=True, name="sunucu").start()

    if not wait_for_server(url):
        show_error("Sunucu başlatılamadı. Ayrıntı için crow-hata.log dosyasına bak.")
        return

    # Protokolle link geldiyse sunucu hazır olunca ilet
    if protocol_payload and protocol_payload.get("url"):
        try:
            req = urllib.request.Request(
                f"{url}/api/incoming",
                data=json.dumps(protocol_payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            urllib.request.urlopen(req, timeout=2.0).close()
        except Exception:
            pass

    try:
        import webview
    except Exception:
        log_exception()
        keep_alive(url)
        return

    state = {
        "quitting": False,
        "tray_ready": False,
        "notify": None,
        "form": None,
        "action_type": None,
        "window_state_normal": None,
        "window_state_minimized": None,
    }

    try:
        window = webview.create_window(
            WINDOW_TITLE,
            url,
            width=1140,
            height=830,
            min_size=(420, 600),
            background_color="#0a0c10",
            hidden=TEST_MODE or start_hidden,
        )

        def invoke_ui(fn) -> bool:
            form = state["form"]
            action_t = state["action_type"]
            if form is None or action_t is None:
                return False
            try:
                if form.IsDisposed:
                    return False
                if form.InvokeRequired:
                    form.BeginInvoke(action_t(fn))
                else:
                    fn()
                return True
            except Exception:
                return False

        def focus_window() -> None:
            def _do_show() -> None:
                form = state["form"]
                if form is None or form.IsDisposed:
                    return
                form.ShowInTaskbar = True
                try:
                    form.Opacity = 1.0
                except Exception:
                    pass
                form.Show()
                if state["window_state_normal"] is not None:
                    form.WindowState = state["window_state_normal"]
                try:
                    hwnd = int(form.Handle.ToInt64())
                except Exception:
                    hwnd = 0
                _win32_force_foreground(hwnd)
                form.BringToFront()
                form.Activate()
                prev_top = form.TopMost
                form.TopMost = True
                form.TopMost = prev_top

            if not invoke_ui(_do_show):
                try:
                    window.show()
                    window.restore()
                except Exception:
                    pass

        def hide_to_tray() -> None:
            def _do_hide() -> None:
                form = state["form"]
                if form is None or form.IsDisposed:
                    return
                form.ShowInTaskbar = False
                form.Hide()

            invoke_ui(_do_hide)

        def open_folder() -> None:
            try:
                folder = app_module.get_download_dir()
                if sys.platform == "win32":
                    os.startfile(str(folder))  # type: ignore[attr-defined]
            except Exception:
                pass

        def dispose_tray() -> None:
            notify = state["notify"]
            state["notify"] = None
            state["tray_ready"] = False
            if notify is not None:
                try:
                    notify.Visible = False
                    notify.Dispose()
                except Exception:
                    pass

        def exit_app() -> None:
            if state["quitting"]:
                return
            state["quitting"] = True
            app_module.WINDOW_ALIVE = False

            def _shutdown_worker() -> None:
                try:
                    app_module.shutdown_cleanly(wait_seconds=1.2)
                except Exception:
                    pass

                def _do_close() -> None:
                    dispose_tray()
                    form = state["form"]
                    if form is not None and not form.IsDisposed:
                        form.Close()

                invoke_ui(_do_close)

                def _force_exit() -> None:
                    dispose_tray()
                    try:
                        port_file_path().unlink(missing_ok=True)
                    except Exception:
                        pass
                    os._exit(0)

                threading.Timer(0.6, _force_exit).start()

            threading.Thread(target=_shutdown_worker, daemon=True, name="crow-shutdown").start()

        def pick_folder(initial: str) -> str:
            folder_mode = getattr(
                getattr(webview, "FileDialog", None),
                "FOLDER",
                getattr(webview, "FOLDER_DIALOG", 20),
            )
            result = window.create_file_dialog(folder_mode, directory=initial or "")
            if isinstance(result, (list, tuple)) and result:
                return str(result[0] or "")
            if isinstance(result, str):
                return result
            return ""

        def attach_winforms_tray() -> None:
            """Chester'in WinForms STA arayüz thread'inde tepsi ikonu ve kapanış kancasını kurar."""
            if sys.platform != "win32":
                return
            try:
                import webview.platforms.winforms as wf
                from System import Action
                from System.Drawing import Icon, SystemIcons
                from System.Windows.Forms import (
                    ContextMenuStrip,
                    FormWindowState,
                    MouseButtons,
                    NotifyIcon,
                )

                # Yavaş Windows başlangıcında BrowserForm oluşumu 10+ saniye sürebilir.
                form = None
                for _ in range(300):
                    form = wf.BrowserView.instances.get(window.uid)
                    if form is not None and form.IsHandleCreated:
                        break
                    time.sleep(0.05)
                if form is None:
                    return

                state["form"] = form
                state["action_type"] = Action
                state["window_state_normal"] = FormWindowState.Normal
                state["window_state_minimized"] = FormWindowState.Minimized

                def _setup_on_ui() -> None:
                    try:
                        ico_path = resource_root() / "assets" / "crow.ico"
                        app_icon = (
                            Icon(str(ico_path))
                            if ico_path.is_file()
                            else SystemIcons.Application
                        )
                        try:
                            form.Icon = app_icon
                        except Exception:
                            pass

                        if not TEST_MODE:
                            notify = NotifyIcon()
                            notify.Icon = app_icon
                            notify.Text = WINDOW_TITLE
                            notify.Visible = True

                            menu = ContextMenuStrip()
                            item_open = menu.Items.Add("Chester'ı Aç")
                            item_open.Click += lambda _s, _e: focus_window()
                            item_folder = menu.Items.Add("İndirme Klasörünü Aç")
                            item_folder.Click += lambda _s, _e: open_folder()
                            menu.Items.Add("-")
                            item_quit = menu.Items.Add("Çıkış")
                            item_quit.Click += lambda _s, _e: exit_app()

                            notify.ContextMenuStrip = menu
                            notify.DoubleClick += lambda _s, _e: focus_window()

                            def _on_mouse_click(_s, e) -> None:
                                if e.Button == MouseButtons.Left:
                                    focus_window()

                            notify.MouseClick += _on_mouse_click
                            notify.BalloonTipClicked += lambda _s, _e: focus_window()
                            state["notify"] = notify
                            state["tray_ready"] = True

                            if start_hidden:
                                form.ShowInTaskbar = False
                                form.Hide()
                    except Exception:
                        log_exception()

                form.BeginInvoke(Action(_setup_on_ui))
            except Exception:
                log_exception()

        def on_closing():
            if TEST_MODE or state["quitting"] or not state["tray_ready"]:
                dispose_tray()
                return True
            hide_to_tray()
            return False

        window.events.closing += on_closing

        def show_tray_notification(title: str, message: str) -> None:
            def _do_notify() -> None:
                notify = state["notify"]
                form = state["form"]
                if notify is None or not state["tray_ready"]:
                    return
                # Yalnızca pencere gizliyse veya simge durumundaysa balon bildirim göster
                is_hidden = form is None or not form.Visible or form.WindowState == state["window_state_minimized"]
                if not is_hidden:
                    return
                try:
                    from System.Windows.Forms import ToolTipIcon

                    notify.ShowBalloonTip(
                        3200,
                        str(title or WINDOW_TITLE)[:60],
                        str(message or "")[:200],
                        ToolTipIcon.Info,
                    )
                except Exception:
                    pass

            invoke_ui(_do_notify)

        def read_clipboard_text() -> str:
            holder = {"text": ""}
            done_evt = threading.Event()

            def _do_clip() -> None:
                try:
                    from System.Windows.Forms import Clipboard

                    if Clipboard.ContainsText():
                        holder["text"] = str(Clipboard.GetText() or "")
                except Exception:
                    pass
                finally:
                    done_evt.set()

            if invoke_ui(_do_clip):
                done_evt.wait(timeout=0.35)
            return holder["text"]

        def on_webview_ready() -> None:
            app_module.WINDOW_ALIVE = True
            app_module.FOCUS_CALLBACK = focus_window
            app_module.QUIT_CALLBACK = exit_app
            app_module.PICK_FOLDER_CALLBACK = pick_folder
            app_module.NOTIFY_CALLBACK = show_tray_notification
            app_module.CLIPBOARD_READER_CALLBACK = read_clipboard_text
            attach_winforms_tray()
            if TEST_MODE:
                time.sleep(3.5)
                exit_app()

        webview.start(on_webview_ready)
        dispose_tray()
        app_module.WINDOW_ALIVE = False
    except Exception:
        dispose_tray()
        try:
            app_module.WINDOW_ALIVE = False
            app_module.FOCUS_CALLBACK = None
            app_module.PICK_FOLDER_CALLBACK = None
        except Exception:
            pass
        log_exception()
        show_error(
            "Masaüstü penceresi açılamadı, uygulama tarayıcıda açılıyor.\n\n"
            "Ayrıntı: crow-hata.log"
        )
        keep_alive(url)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        log_exception()
        show_error("Chester Download Manager başlatılamadı. Ayrıntı: crow-hata.log")
        raise
