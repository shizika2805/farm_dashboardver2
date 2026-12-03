#!/usr/bin/env python3
"""
Raspberry Pi camera -> web (MJPEG) stream for the Verdant dashboard.

Run on the Raspberry Pi:
    python3 pi_camera_stream.py

Then put this address in the dashboard (Settings -> Raspberry Pi stream address):
    http://<PI-IP-ADDRESS>:8000/stream.mjpg

Optional settings (environment variables):
    PORT=8000            port number
    WIDTH=640 HEIGHT=480 picture size
    QUALITY=70           JPEG quality (1-100)
    FLIP=1               turn the picture 180 degrees (camera mounted upside down)
    ALLOW_ORIGIN=*       which website may read the stream (CORS). "*" = any.
"""
import io
import logging
import os
import socketserver
from http import server
from threading import Condition

from picamera2 import Picamera2
from picamera2.encoders import JpegEncoder
from picamera2.outputs import FileOutput

PORT = int(os.getenv("PORT", "8000"))
WIDTH = int(os.getenv("WIDTH", "640"))
HEIGHT = int(os.getenv("HEIGHT", "480"))
QUALITY = int(os.getenv("QUALITY", "70"))
FLIP = os.getenv("FLIP", "0") == "1"
ALLOW_ORIGIN = os.getenv("ALLOW_ORIGIN", "*")


class StreamingOutput(io.BufferedIOBase):
    """Keeps the newest JPEG picture from the camera."""

    def __init__(self):
        self.frame = None
        self.condition = Condition()

    def write(self, buf):
        with self.condition:
            self.frame = bytes(buf)
            self.condition.notify_all()
        return len(buf)


output = StreamingOutput()


class Handler(server.BaseHTTPRequestHandler):
    def _cors(self):
        # CORS: lets the dashboard read pictures from this stream (needed for AI detection).
        self.send_header("Access-Control-Allow-Origin", ALLOW_ORIGIN)
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Cross-Origin-Resource-Policy", "cross-origin")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?")[0]

        if path in ("/", "/index.html"):
            page = b"<html><body style='margin:0;background:#000'><img src='/stream.mjpg' style='width:100%'></body></html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.send_header("Content-Length", str(len(page)))
            self._cors()
            self.end_headers()
            self.wfile.write(page)

        elif path == "/health":
            body = b"ok"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(body)))
            self._cors()
            self.end_headers()
            self.wfile.write(body)

        elif path == "/snapshot.jpg":
            with output.condition:
                output.condition.wait(timeout=5)
                frame = output.frame
            if frame is None:
                self.send_error(503, "Camera not ready")
                return
            self.send_response(200)
            self.send_header("Content-Type", "image/jpeg")
            self.send_header("Content-Length", str(len(frame)))
            self.send_header("Cache-Control", "no-store")
            self._cors()
            self.end_headers()
            self.wfile.write(frame)

        elif path == "/stream.mjpg":
            self.send_response(200)
            self.send_header("Age", "0")
            self.send_header("Cache-Control", "no-cache, private")
            self.send_header("Pragma", "no-cache")
            self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=FRAME")
            self._cors()
            self.end_headers()
            try:
                while True:
                    with output.condition:
                        output.condition.wait()
                        frame = output.frame
                    self.wfile.write(b"--FRAME\r\n")
                    self.send_header("Content-Type", "image/jpeg")
                    self.send_header("Content-Length", str(len(frame)))
                    self.end_headers()
                    self.wfile.write(frame)
                    self.wfile.write(b"\r\n")
            except Exception as error:  # the browser closed the stream
                logging.info("Viewer %s left: %s", self.client_address, error)
        else:
            self.send_error(404)

    def log_message(self, fmt, *args):
        pass  # keep the terminal quiet


class Server(socketserver.ThreadingMixIn, server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    logging.basicConfig(level=logging.INFO)
    camera = Picamera2()
    kwargs = {"main": {"size": (WIDTH, HEIGHT)}}
    if FLIP:
        from libcamera import Transform
        kwargs["transform"] = Transform(hflip=1, vflip=1)
    camera.configure(camera.create_video_configuration(**kwargs))
    camera.start_recording(JpegEncoder(q=QUALITY), FileOutput(output))
    try:
        from libcamera import controls
        camera.set_controls({"AfMode": controls.AfModeEnum.Continuous})
    except Exception:
        pass
    print(f"Camera stream running on port {PORT}")
    print(f"Open:  http://<PI-IP-ADDRESS>:{PORT}/stream.mjpg   (find the address with: hostname -I)")
    try:
        Server(("", PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        camera.stop_recording()


if __name__ == "__main__":
    main()
