#!/usr/bin/env python3
"""USB webcam -> MJPEG stream for the dashboard (same address style as pi_camera_stream.py).

Run (inside .venv-ml):  python hardware/usb_camera_stream.py
Stream address:         http://127.0.0.1:8000/stream.mjpg
Settings (environment variables): CAMERA=0 PORT=8000 WIDTH=640 HEIGHT=480 QUALITY=80 FPS=10 FLIP=0
"""
import os
import socketserver
import threading
import time
from http import server

import cv2

CAMERA = os.getenv("CAMERA", "0")
PORT = int(os.getenv("PORT", "8000"))
WIDTH = int(os.getenv("WIDTH", "640"))
HEIGHT = int(os.getenv("HEIGHT", "480"))
QUALITY = int(os.getenv("QUALITY", "80"))
FPS = max(1, int(os.getenv("FPS", "10")))
FLIP = os.getenv("FLIP", "0") == "1"
HOST = os.getenv("HOST", "127.0.0.1")   # use 0.0.0.0 only if other devices must read the stream

latest = {"jpg": None}
cond = threading.Condition()


def grab():
    source = int(CAMERA) if CAMERA.isdigit() else CAMERA
    cap = cv2.VideoCapture(source)
    cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, WIDTH)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, HEIGHT)
    if not cap.isOpened():
        raise SystemExit(f"Could not open camera {CAMERA}. Check: ls /dev/video*")
    print(f"Camera {CAMERA} opened", flush=True)
    delay = 1.0 / FPS
    while True:
        ok, frame = cap.read()
        if not ok:
            time.sleep(0.5)
            continue
        if FLIP:
            frame = cv2.rotate(frame, cv2.ROTATE_180)
        ok, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, QUALITY])
        if ok:
            with cond:
                latest["jpg"] = buf.tobytes()
                cond.notify_all()
        time.sleep(delay)


class Handler(server.BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path.startswith("/stream.mjpg"):
            self.send_response(200)
            self.send_header("Age", "0")
            self.send_header("Cache-Control", "no-cache, private")
            self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
            self.end_headers()
            try:
                while True:
                    with cond:
                        cond.wait(timeout=5)
                        jpg = latest["jpg"]
                    if jpg is None:
                        continue
                    self.wfile.write(b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: %d\r\n\r\n" % len(jpg))
                    self.wfile.write(jpg + b"\r\n")
            except (BrokenPipeError, ConnectionResetError):
                pass
        elif self.path.startswith("/snapshot.jpg"):
            with cond:
                jpg = latest["jpg"]
            if jpg is None:
                self.send_error(503, "No frame yet")
                return
            self.send_response(200)
            self.send_header("Content-Type", "image/jpeg")
            self.send_header("Content-Length", str(len(jpg)))
            self.end_headers()
            self.wfile.write(jpg)
        else:
            self.send_error(404)


class Server(socketserver.ThreadingMixIn, server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    threading.Thread(target=grab, daemon=True).start()
    print(f"Stream on http://{HOST}:{PORT}/stream.mjpg", flush=True)
    Server((HOST, PORT), Handler).serve_forever()
