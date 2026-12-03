#!/usr/bin/env python3
"""Live camera -> MJPEG stream for the farm dashboard. Tries a USB webcam first, then the Pi camera.
Settings (environment variables): CAMERA=auto|usb|pi  PORT=8010  FLIP=1 (turn 180) or 0  USB_INDEX=  WIDTH  HEIGHT  QUALITY  FPS  HOST"""
import glob, io, logging, os, socketserver, threading, time
from http import server

HOST = os.getenv("HOST", "127.0.0.1")
PORT = int(os.getenv("PORT", "8010"))
WIDTH = int(os.getenv("WIDTH", "640"))
HEIGHT = int(os.getenv("HEIGHT", "480"))
QUALITY = int(os.getenv("QUALITY", "80"))
FPS = float(os.getenv("FPS", "15"))
CAMERA = os.getenv("CAMERA", "auto").lower()
USB_INDEX = os.getenv("USB_INDEX", "")
FLIP = os.getenv("FLIP", "")  # "1" = turn 180 degrees, "0" = normal, empty = automatic

class Latest:
    def __init__(self):
        self.frame = None
        self.cond = threading.Condition()
    def put(self, jpeg):
        with self.cond:
            self.frame = jpeg
            self.cond.notify_all()

latest = Latest()

def usb_nodes():
    nodes = []
    for path in glob.glob("/sys/class/video4linux/video*"):
        try:
            if "/usb" in os.path.realpath(os.path.join(path, "device")):
                nodes.append(int(path.rsplit("video", 1)[1]))
        except Exception:
            pass
    return sorted(nodes)

def open_usb():
    import cv2
    indexes = [int(USB_INDEX)] if USB_INDEX != "" else usb_nodes()
    for i in indexes:
        cap = cv2.VideoCapture(i, cv2.CAP_V4L2)
        if not cap.isOpened():
            cap.release()
            continue
        cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, WIDTH)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, HEIGHT)
        for _ in range(10):
            ok, frame = cap.read()
            if ok and frame is not None:
                logging.info("USB webcam found at /dev/video%d", i)
                return cap
            time.sleep(0.2)
        cap.release()
    return None

def usb_loop(cap):
    import cv2
    flip = FLIP == "1"
    fails = 0
    while True:
        started = time.time()
        ok, frame = cap.read()
        if not ok or frame is None:
            fails += 1
            if fails > 50:
                logging.error("USB webcam stopped sending pictures. Restarting.")
                os._exit(1)  # the service restarts this program by itself
            time.sleep(0.1)
            continue
        fails = 0
        if flip:
            frame = cv2.rotate(frame, cv2.ROTATE_180)
        ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), QUALITY])
        if ok:
            latest.put(buf.tobytes())
        rest = 1.0 / FPS - (time.time() - started)
        if rest > 0:
            time.sleep(rest)

def start_pi():
    from picamera2 import Picamera2
    from picamera2.encoders import JpegEncoder
    from picamera2.outputs import FileOutput
    class Out(io.BufferedIOBase):
        def write(self, buf):
            latest.put(bytes(buf))
            return len(buf)
    cam = Picamera2()
    kwargs = {"main": {"size": (WIDTH, HEIGHT)}}
    if FLIP != "0":
        from libcamera import Transform
        kwargs["transform"] = Transform(hflip=1, vflip=1)
    cam.configure(cam.create_video_configuration(**kwargs))
    cam.start_recording(JpegEncoder(q=QUALITY), FileOutput(Out()))
    try:
        from libcamera import controls
        cam.set_controls({"AfMode": controls.AfModeEnum.Continuous})
    except Exception:
        pass
    logging.info("Raspberry Pi camera started")
    return cam

def start_camera():
    if CAMERA in ("auto", "usb"):
        cap = None
        try:
            cap = open_usb()
        except Exception as error:
            logging.warning("USB check failed: %s", error)
        if cap is not None:
            threading.Thread(target=usb_loop, args=(cap,), daemon=True).start()
            return "USB webcam"
        if CAMERA == "usb":
            raise SystemExit("No USB webcam found.")
        logging.info("No USB webcam found. Trying the Raspberry Pi camera.")
    start_pi()
    return "Raspberry Pi camera"

class Handler(server.BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/health":
            self.send_response(200); self.send_header("Content-Type", "text/plain"); self.end_headers(); self.wfile.write(b"ok")
        elif path == "/snapshot.jpg":
            with latest.cond:
                latest.cond.wait(timeout=5)
                frame = latest.frame
            if frame is None:
                self.send_error(503, "Camera not ready"); return
            self.send_response(200); self.send_header("Content-Type", "image/jpeg")
            self.send_header("Content-Length", str(len(frame))); self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(frame)
        elif path == "/stream.mjpg":
            self.send_response(200)
            self.send_header("Cache-Control", "no-cache, private")
            self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=FRAME")
            self.end_headers()
            try:
                while True:
                    with latest.cond:
                        latest.cond.wait(timeout=5)
                        frame = latest.frame
                    if frame is None:
                        continue
                    self.wfile.write(b"--FRAME\r\nContent-Type: image/jpeg\r\nContent-Length: " + str(len(frame)).encode() + b"\r\n\r\n")
                    self.wfile.write(frame)
                    self.wfile.write(b"\r\n")
            except Exception:
                pass  # the browser closed the stream
        else:
            self.send_error(404)
    def log_message(self, fmt, *args):
        pass

class Server(socketserver.ThreadingMixIn, server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True

def main():
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    which = start_camera()
    print(f"Camera stream running on {HOST}:{PORT} using the {which}", flush=True)
    Server((HOST, PORT), Handler).serve_forever()

if __name__ == "__main__":
    main()
