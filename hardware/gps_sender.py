import json
import os
import time
import urllib.request
import urllib.error
import serial

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV_FILE = os.path.join(BASE_DIR, ".env.local")

def read_env(name):
    if not os.path.exists(ENV_FILE):
        return None

    with open(ENV_FILE, encoding="utf-8") as file:
        for line in file:
            line = line.strip()
            if line.startswith(name + "="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    return None

TOKEN = read_env("DEVICE_TOKEN")
APP_URL = os.getenv("VERDANT_APP_URL", "http://127.0.0.1:3000").rstrip("/")
API_URL = f"{APP_URL}/api/device"
SERIAL_PORT = os.getenv("GPS_SERIAL_PORT", "/dev/serial0")
BAUD_RATE = int(os.getenv("GPS_BAUD_RATE", "115200"))

if not TOKEN:
    raise SystemExit("ERROR: DEVICE_TOKEN missing from .env.local")

latest = {
    "latitude": None,
    "longitude": None,
    "altitude": None,
    "fix_quality": 0,
    "satellites": 0,
}

last_sent = 0
last_status = 0
last_gga = 0
had_fix = False
transmission_failures = 0

def to_decimal(value, direction):
    if not value:
        return None

    degrees = int(float(value) / 100)
    minutes = float(value) - degrees * 100
    result = degrees + minutes / 60

    return -result if direction in ("S", "W") else result

def send_gps():
    payload = {
        "latitude": latest["latitude"],
        "longitude": latest["longitude"],
        "altitude": latest["altitude"],
        "detections": [],
    }

    request = urllib.request.Request(
        API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {TOKEN}",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=5) as response:
            print(
                f"GPS SENT: HTTP {response.status} | "
                f"{latest['latitude']:.6f}, {latest['longitude']:.6f}",
                flush=True
            )
            return 200 <= response.status < 300
    except urllib.error.HTTPError as error:
        print(f"API ERROR: HTTP {error.code}", flush=True)
        print(error.read().decode(errors="replace"), flush=True)
        return False
    except Exception as error:
        print(f"CONNECTION ERROR: {error}", flush=True)
        return False

def main():
    global last_sent, last_status, last_gga, had_fix, transmission_failures

    print("Starting GPS sender...", flush=True)
    print(f"Serial: {SERIAL_PORT} {BAUD_RATE}", flush=True)
    print(f"API: {API_URL}", flush=True)

    while True:
        try:
            with serial.Serial(
                SERIAL_PORT,
                BAUD_RATE,
                timeout=1
            ) as gps:

                print("GPS SERIAL CONNECTED", flush=True)

                while True:
                    raw = gps.readline()
                    now = time.monotonic()

                    if raw:
                        line = raw.decode(
                            "ascii", errors="ignore"
                        ).strip()

                        if line.startswith("$") and line.split(",")[0].endswith("GGA"):
                            fields = line.split(",")

                            if len(fields) >= 11:
                                last_gga = now

                                try:
                                    quality = int(fields[6] or 0)
                                    satellites = int(fields[7] or 0)

                                    latest["satellites"] = satellites
                                    latest["fix_quality"] = quality

                                    if quality > 0:
                                        latitude = to_decimal(
                                            fields[2], fields[3]
                                        )
                                        longitude = to_decimal(
                                            fields[4], fields[5]
                                        )

                                        if latitude is not None and longitude is not None:
                                            latest["latitude"] = latitude
                                            latest["longitude"] = longitude
                                            latest["altitude"] = (
                                                float(fields[9])
                                                if fields[9] else None
                                            )

                                            if not had_fix:
                                                print(
                                                    f"GPS FIX ACQUIRED | "
                                                    f"Satellites: {satellites}",
                                                    flush=True
                                                )

                                            had_fix = True

                                    elif had_fix:
                                        print(
                                            "GPS FIX LOST",
                                            flush=True
                                        )
                                        had_fix = False

                                except (ValueError, IndexError):
                                    print("Invalid GGA sentence", flush=True)

                    # Send valid GPS coordinates every 2 seconds.
                    retry_delay = min(30, 2 * (2 ** min(transmission_failures, 4)))
                    if (
                        latest["fix_quality"] > 0
                        and latest["latitude"] is not None
                        and now - last_sent >= retry_delay
                    ):
                        if send_gps():
                            if transmission_failures:
                                print("DATA LINK RECOVERED", flush=True)
                            transmission_failures = 0
                        else:
                            transmission_failures += 1
                            print(f"DATA LINK RETRY: attempt {transmission_failures}; next try in {min(30, 2 * (2 ** min(transmission_failures, 4)))}s", flush=True)
                        last_sent = now

                    # Always report status every 5 seconds.
                    if now - last_status >= 5:
                        if now - last_gga > 5:
                            print(
                                "GPS STATUS: No GGA data received. "
                                "Check GPS serial output.",
                                flush=True
                            )
                        elif latest["fix_quality"] == 0:
                            print(
                                f"GPS STATUS: Waiting for satellite fix | "
                                f"Satellites used: {latest['satellites']} | "
                                "Fix quality: 0",
                                flush=True
                            )
                        elif latest["latitude"] is not None:
                            print(
                                f"GPS STATUS: FIXED | "
                                f"Satellites: {latest['satellites']}",
                                flush=True
                            )

                        last_status = now

        except serial.SerialException as error:
            print(f"GPS SERIAL ERROR: {error}", flush=True)
            time.sleep(3)

        except KeyboardInterrupt:
            print("\nGPS sender stopped.", flush=True)
            break

if __name__ == "__main__":
    main()
