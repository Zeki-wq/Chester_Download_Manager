# -*- coding: utf-8 -*-
"""Chester Download Manager v2.0 automated unittest suite."""
from __future__ import annotations

import hashlib
import http.server
import json
import os
import re
import socketserver
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.environ["NO_PROXY"] = "127.0.0.1,localhost"
os.environ["no_proxy"] = "127.0.0.1,localhost"
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import downloader
import app as app_mod
import desktop as desktop_mod

PAYLOAD_SLOW = os.urandom(2 * 1024 * 1024)
PAYLOAD_ZIP = os.urandom(256 * 1024)


class _TestHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"

    def log_message(self, format, *args):
        pass

    def do_GET(self):
        path = self.path.split("?")[0]
        rng = self.headers.get("Range")
        if path in ("/slow.bin", "/slow-refreshed.bin"):
            data = PAYLOAD_SLOW
            total = len(data)
            if rng and rng.startswith("bytes="):
                spec = rng[6:].split(",")[0].strip()
                s, _, e = spec.partition("-")
                start = int(s) if s else 0
                end = min(int(e) if e else total - 1, total - 1)
                chunk = data[start:end + 1]
                self.send_response(206)
                self.send_header("Content-Type", "application/octet-stream")
                self.send_header("Content-Range", f"bytes {start}-{end}/{total}")
                self.send_header("Content-Length", str(len(chunk)))
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("ETag", '"slow-v2"')
                self.end_headers()
                if rng == "bytes=0-0":
                    self.wfile.write(chunk)
                    return
                pos = 0
                while pos < len(chunk):
                    try:
                        self.wfile.write(chunk[pos:pos + 32768])
                        self.wfile.flush()
                    except OSError:
                        return
                    pos += 32768
                    time.sleep(0.02)
            else:
                self.send_response(200)
                self.send_header("Content-Type", "application/octet-stream")
                self.send_header("Content-Length", str(total))
                self.send_header("ETag", '"slow-v2"')
                self.end_headers()
                pos = 0
                while pos < total:
                    try:
                        self.wfile.write(data[pos:pos + 32768])
                        self.wfile.flush()
                    except OSError:
                        return
                    pos += 32768
                    time.sleep(0.02)
        elif path == "/dl-no-ext":
            data = PAYLOAD_ZIP
            self.send_response(200)
            self.send_header("Content-Type", "application/zip")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Content-Disposition", "attachment; filename*=UTF-8''arsiv%20paketi.zip")
            self.end_headers()
            self.wfile.write(data)
        elif path == "/watch":
            body = b"<html><body>Video Page</body></html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.send_header("Content-Length", "0")
            self.end_headers()


class _Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        pass


class ChesterTestSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = _Server(("127.0.0.1", 0), _TestHandler)
        cls.port = cls.srv.server_address[1]
        cls.base = f"http://127.0.0.1:{cls.port}"
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.tmp = Path(tempfile.mkdtemp(prefix="chester-unit-"))
        app_mod.CONFIG_PATH = cls.tmp / "ayarlar.json"
        app_mod.HISTORY_PATH = cls.tmp / "gecmis.json"
        app_mod.DOWNLOAD_DIR = cls.tmp / "downloads"
        app_mod.DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)
        app_mod.CONFIG = dict(app_mod.DEFAULT_CONFIG)
        with app_mod.JOBS_LOCK:
            app_mod.JOBS.clear()
        with app_mod.INCOMING_LOCK:
            app_mod.INCOMING_URLS.clear()
        cls.client = app_mod.app.test_client()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def test_single_stream_cancel_and_resume_integrity(self):
        dl_dir = self.tmp / "single_resume"
        job = {"cancel": False}
        threading.Timer(0.35, lambda: job.__setitem__("cancel", True)).start()
        with self.assertRaises(downloader.Cancelled):
            downloader.download_file(f"{self.base}/slow.bin", dl_dir, job, segments=1)
        out = downloader.download_file(f"{self.base}/slow.bin", dl_dir, {"cancel": False}, segments=1)
        self.assertEqual(
            hashlib.sha256(out.read_bytes()).hexdigest(),
            hashlib.sha256(PAYLOAD_SLOW).hexdigest(),
        )

    def test_refresh_url_preserves_partial_progress(self):
        dl_dir = self.tmp / "url_refresh"
        job = {"cancel": False}
        threading.Timer(0.35, lambda: job.__setitem__("cancel", True)).start()
        with self.assertRaises(downloader.Cancelled):
            downloader.download_file(f"{self.base}/slow.bin", dl_dir, job, filename="myfile.bin", segments=1)
        self.assertTrue(downloader.refresh_partial_url(dl_dir, "myfile.bin", f"{self.base}/slow-refreshed.bin"))
        out = downloader.download_file(f"{self.base}/slow-refreshed.bin", dl_dir, {"cancel": False}, filename="myfile.bin", segments=1)
        self.assertEqual(
            hashlib.sha256(out.read_bytes()).hexdigest(),
            hashlib.sha256(PAYLOAD_SLOW).hexdigest(),
        )

    def test_html_blocked_in_file_mode(self):
        with self.assertRaises(downloader.DownloadError):
            downloader.download_file(f"{self.base}/watch", self.tmp / "html_block", {"cancel": False}, segments=1)

    def test_auto_categorize_after_probe(self):
        app_mod.CONFIG["auto_categorize"] = True
        try:
            r = self.client.post("/api/download", json={"mode": "file", "url": f"{self.base}/dl-no-ext"})
            self.assertEqual(r.status_code, 202)
            jid = r.get_json()["job"]["id"]
            cur = None
            for _ in range(50):
                j = self.client.get("/api/jobs").get_json()["jobs"]
                cur = next((x for x in j if x["id"] == jid), None)
                if cur and cur["status"] in ("done", "error"):
                    break
                time.sleep(0.1)
            self.assertIsNotNone(cur)
            self.assertEqual(cur["status"], "done")
            self.assertEqual(Path(cur["save_dir"]).name, "Arşivler")
        finally:
            app_mod.CONFIG["auto_categorize"] = False

    def test_start_paused_and_scheduler_endpoint(self):
        r = self.client.post("/api/download", json={"mode": "file", "url": f"{self.base}/dl-no-ext", "start_paused": True})
        self.assertEqual(r.status_code, 202)
        self.assertEqual(r.get_json()["job"]["status"], "cancelled")
        rs = self.client.post("/api/schedule", json={"schedule_time": "03:15", "on_queue_done": "sleep"})
        self.assertEqual(rs.status_code, 200)
        self.assertEqual(rs.get_json()["schedule_time"], "03:15")
        self.client.post("/api/schedule", json={"schedule_time": "", "on_queue_done": "none"})

    def test_idm_incoming_auto_starts_in_backend(self):
        app_mod.CONFIG["auto_start_files"] = True
        r = self.client.post(
            "/api/incoming",
            json={"url": f"{self.base}/dl-no-ext", "source": "browser_download"},
            headers={"Origin": "chrome-extension://abcdef"},
        )
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json()["action"], "started")

    def test_merged_job_file_path_with_brackets(self):
        d = self.tmp / "merged_path"
        d.mkdir(exist_ok=True)
        real = d / "Clip [xY_123].mp4"
        real.write_bytes(b"ok")
        found = app_mod.job_file_path({"status": "done", "filename": "Clip [xY_123].f137.mp4", "save_dir": str(d)})
        self.assertEqual(found, real)

    def test_csrf_blocks_foreign_origin(self):
        r = self.client.post("/api/quit", headers={"Origin": "https://evil.example"})
        self.assertEqual(r.status_code, 403)

    def test_settings_partial_update_preserves_cookies(self):
        self.client.post("/api/settings", json={"cookies_from_browser": "chrome"})
        r = self.client.post("/api/settings", json={"language": "en"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json()["cookies_from_browser"], "chrome")
        self.client.post("/api/settings", json={"language": "tr", "cookies_from_browser": ""})

    def test_frontend_dom_ids_and_extension_manifest(self):
        html_text = (ROOT / "static" / "index.html").read_text(encoding="utf-8")
        js_text = (ROOT / "static" / "app.js").read_text(encoding="utf-8")
        all_ids = set(re.findall(r'\bid="([^"]+)"', html_text)) | set(re.findall(r'\bid="([^"]+)"', js_text))
        queried = sorted(set(re.findall(r'\$\("#([A-Za-z0-9_-]+)"\)', js_text)))
        missing = [q for q in queried if q not in all_ids]
        self.assertEqual(missing, [])
        manifest = json.loads((ROOT / "chrome-eklenti" / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["version"], "2.0.0")
        self.assertIn("scripting", manifest["permissions"])
        self.assertIn("webNavigation", manifest["permissions"])

    def test_youtube_strips_raw_cookie_header(self):
        hdrs = {"Cookie": "SID=abc; SAPISID=xyz", "Referer": "https://www.youtube.com/watch?v=5IY-HfhjBYo"}
        self.assertEqual(app_mod.ytdlp_safe_headers("https://www.youtube.com/watch?v=5IY-HfhjBYo", hdrs), {})
        self.assertEqual(app_mod.ytdlp_safe_headers("https://example.com/video.m3u8", hdrs), hdrs)

    def test_protocol_parser(self):
        orig = list(sys.argv)
        try:
            sys.argv = ["desktop.py", "--open", "chester://download?url=https%3A%2F%2Fyoutu.be%2Fabc&title=Demo"]
            parsed = desktop_mod.parse_protocol_arg()
            self.assertIsNotNone(parsed)
            self.assertEqual(parsed["url"], "https://youtu.be/abc")
        finally:
            sys.argv = orig


if __name__ == "__main__":
    unittest.main()
