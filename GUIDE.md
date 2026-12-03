# Verdant: making it real (data, GPS, deployment)

Simple steps. Do them in order.

## 0. Demo or real?

- The **demo farm** has made-up history. Never use it for your paper or your farm.
- A **real account** starts empty. Every number you see in it comes from a real camera scan.
- Always click **Create account**, not "Try the demo farm".

---

## 1. Collect a real dataset

Your three models were trained on public pictures. Public pictures usually have plain backgrounds. Your farm does not. The models need **your own farm photos** to work well in the field.

### What to photograph

| Item | Rule of thumb |
|---|---|
| Photos per class (for example "Tomato early blight") | At least 100 to start. 300 to 500 is much better. |
| Healthy leaves | As many as the sick ones. Do not take only sick leaves. |
| "Other" pictures | 100+ of soil, hands, sky, weeds, other plants. This teaches the app to say Unknown. |
| Distance | 20 to 50 cm from one leaf. Your models look at one leaf, not a whole field. |
| Variety | Morning, noon, afternoon. Sun and shade. Young and old leaves. Different plants. Front and back of leaves. |
| Phone | Hold steady. No filters. No zoom blur. |

### Make the labels correct

A wrong label teaches the model a wrong thing. Ask a municipal agriculturist or your adviser to **confirm each disease** before you label it.

### Keep the test photos separate

Pictures of the **same leaf or same plant must stay in one group** (train, valid, or test). If one plant is in both train and test, your accuracy looks better than it really is. Split by plant or by day, not by random photo.

### Where to put the photos in the app

1. Open **Training data**.
2. Choose the crop and the label (healthy, wilting, disease, pest) and the group (train, valid, test).
3. Upload photos, or use **Add to training data** in the live view to save a camera picture.
4. Click download when you want a copy.

> The Training data page saves the crop and the status only. It does **not** save the disease name (like "Early blight"). Your classifiers need disease names. So also keep a folder copy on your laptop like this:
>
> ```
> field_data/
>   train/tomato/Tomato___Early_blight/ photo1.jpg ...
>   valid/tomato/Tomato___Early_blight/ ...
>   test/tomato/Tomato___Early_blight/ ...
> ```

### Retrain with your photos

1. Open the Colab notebook of the crop (for example `Tomato_Classifier_Training.ipynb`).
2. Put your field photos into the same `train`, `valid`, and `test` folders as the public photos.
3. Run all cells. Check the test accuracy and the confusion matrix. **Write the test result of the field photos separately.** This is the honest number for your paper.
4. Replace the `.tflite` file and the labels in `ml/models/`.
5. If you added or removed a class, update `ml/models/labels_map.json` too.
6. Restart the model server.

---

## 2. Run it for real on your computer

Follow the steps from before: `.env`, `npm install`, `npx drizzle-kit push`, `npm run dev`, and the model server. The commands did not change.

Check that you are really collecting data:
1. Go to **Drone live view**, allow the camera, and scan a real leaf.
2. Open **Crop health** and **History**. You should see your new scan.
3. In **History**, download the CSV. It has the crop, finding, confidence, time, latitude, and longitude.

---

## 3. Real GPS from a phone (works now)

The browser asks the phone for its GPS. Each saved scan gets the position, and the field map follows you.

**Rules**
- The page must open with **https://** (or `localhost`). Phones block the camera and GPS on plain `http://192.168...` addresses. So deploy the app (section 5) and open the https link on the phone.
- Use a **phone, outside**. A laptop has no GPS chip. It guesses from Wi-Fi and is often 50 to 1000 m wrong.
- The app saves a position only when the error is **100 m or better**. Outdoors a phone is usually 3 to 15 m.

**Steps**
1. Open your deployed https link on the phone. Log in.
2. Go to **Drone live view** and tap **Allow** for the camera **and** for location.
3. Under the camera you will see: `GPS on (±8 m).`
4. Walk along your rows and point the camera at leaves.
5. The field map moves to your position and shows the scans. The map refreshes about every 15 seconds.

**If you see**
- `GPS is blocked`: open the browser site settings and allow Location.
- `Waiting for a GPS signal`: go outside, away from roofs.
- `GPS is weak (±300 m)`: results are saved without a position. Move to open sky.

---

## 4. Real GPS on the drone (Raspberry Pi)

The Raspberry Pi reads a GPS module and sends the position with each result.

### What you need
- Raspberry Pi with a camera (or USB camera)
- GPS module, for example u-blox NEO-M8N or NEO-6M, with its antenna
- Internet on the Pi (mobile hotspot or Wi-Fi)

### Wire the GPS (UART)

| GPS module | Raspberry Pi |
|---|---|
| VCC | 3.3 V or 5 V (check your module) |
| GND | GND |
| TX | GPIO15 (RXD, pin 10) |
| RX | GPIO14 (TXD, pin 8) |

TX goes to RX and RX goes to TX. A USB GPS dongle is easier: just plug it in and use `/dev/ttyACM0`.

### Set up the Pi

```sh
sudo raspi-config
# Interface Options -> Serial Port
#   "Login shell over serial?"  -> No
#   "Serial port hardware?"     -> Yes
sudo reboot

sudo apt update
sudo apt install -y gpsd gpsd-clients python3-pip
sudo nano /etc/default/gpsd
```

In that file set:
```
DEVICES="/dev/serial0"
GPSD_OPTIONS="-n"
```
(Use `/dev/ttyACM0` for a USB dongle.) Then:
```sh
sudo systemctl enable --now gpsd
cgps -s
```
Take the Pi **outside with a clear view of the sky**. The first fix can take a few minutes. When `cgps` shows a latitude and longitude, the GPS works.

### Pair the Pi with your dashboard

The GPS sender runs on the Pi and posts readings to the dashboard server over the local Wi-Fi. It does not need internet when both devices are connected to the same hotspot. On the Pi, set `DEVICE_TOKEN` in its `.env.local` and point `VERDANT_APP_URL` at the computer running the dashboard. For the current port 3000 setup:

```sh
export VERDANT_APP_URL="http://192.168.254.116:3000"
python3 hardware/gps_sender.py
```

Install `pyserial` on the Pi if needed (`python3 -m pip install pyserial`). Use the dashboard host's actual hotspot-side IP and port. The sender prints the API address at startup; it should not say `127.0.0.1` unless the dashboard itself is running on the Pi.

### Run the complete dashboard without internet

The website, PostgreSQL database, and model server must be running on the same computer or on devices reachable over the hotspot. The current local configuration points the database to `127.0.0.1:5432` and the model server to `127.0.0.1:8001`, which means those services run on the dashboard host. `PI_CAMERA_URL` currently points to `127.0.0.1:8010`; keep that if the camera stream runs on the dashboard host, or change it to `http://<pi-hotspot-ip>:8000/stream.mjpg` if the stream runs on the Raspberry Pi.

Before leaving internet coverage, install the app dependencies, create the database tables, and download the model files while online. Start these on the dashboard host in separate terminals:

```sh
sudo systemctl start postgresql
```

```sh
set -a
. ./ml/model-server.env
set +a
./.venv-ml/bin/python ./ml/serve_classifiers.py
```

If using a camera attached to the dashboard host, start its stream too:

```sh
./.venv-ml/bin/python ./hardware/camera_stream.py
```

Then start the website:

```sh
npm run dev
```

Connect the phone and dashboard host to the same Raspberry Pi hotspot and open `http://<dashboard-host-ip>:3000` on the phone. The Pi GPS sender uses `VERDANT_APP_URL` above. For a one-time database setup, run `npm run db:push` while PostgreSQL is running.

This setup works with no internet because the hotspot carries local traffic between the phone, dashboard host, and Pi. Do not turn off the hotspot Wi-Fi. The phone's own camera requires HTTPS in mobile browsers; use the Raspberry Pi camera stream on the local network instead. If the database or model server is hosted online, that part will stop working when internet is lost.

### Be honest about accuracy
A normal GPS module is about 2 to 5 m in open sky. It tells you **which part of the field**, not which plant. Write this in your paper.

---

## 5. Deploy it so others can use it

You need three parts: the **database**, the **website**, and the **model server**.

### Option A: Docker on one server (simplest to understand)

On a computer or server with Docker:
1. Open `docker-compose.yml` and change `change-this-db-password` (two places) and `change-this-model-secret` (two places).
2. Run:
```sh
docker compose up --build
```
3. Open http://localhost:3000.

For a phone you still need **https**. Put the server behind a domain with HTTPS (for example with Caddy or a Cloudflare Tunnel).

### Option B: Hosting services

| Part | Where | What to set |
|---|---|---|
| Database | Any hosted PostgreSQL (Neon, Supabase, Railway, Render) | Copy its connection string |
| Website | Render, Railway, or any Node host | `DATABASE_URL`, `MODEL_SERVER_URL`, `MODEL_SERVER_TOKEN`. Build: `npm install && npm run build`. Start: `npm start` |
| Model server | A host that runs Docker, using `ml/Dockerfile` | `MODEL_SERVER_TOKEN` (same secret) |

Create the tables **once** on the hosted database. On your laptop, in the project folder:
```sh
# PowerShell
$env:DATABASE_URL = "paste-the-hosted-connection-string"
npm run db:push
```

Then:
1. Open the website link. Create your real account.
2. Open **Settings** and check that the model is connected.
3. Test with your phone (section 3).

### Keep it safe
- Use a long random `MODEL_SERVER_TOKEN`.
- Never upload your `.env` file.
- Back up the database now and then: `pg_dump "your-connection-string" > backup.sql`.
- Photos are stored inside the database. A few thousand photos can use about a gigabyte. Check your database plan limit.

---

## 6. Known limits

- The leaf check and crop recognition are simple rules, not trained models. Train real ones when you have enough data.
- Each model only knows the classes it was trained on. A different disease will be called the closest known class.
- The 7-day outlook is a straight-line trend estimate from past scan results. It does not use weather data and is not a tested disease forecast.
- The app has one farm per account. There are no admin roles, field zones, or scan delete buttons yet.
- Saved evidence photos come from the Capture button in the browser. The drone script sends results and GPS, not photos.

## 7. Backups, offline uploads, and diagnostics

### Database backups

Photos, scan history, users, settings and prediction snapshots are stored in PostgreSQL. Set `DATABASE_URL` in a protected environment, then run:

```sh
scripts/backup-postgres.sh
```

The script writes a permission-restricted custom-format dump under `backups/database/` and removes local dumps older than 30 days by default. Set `LOOKUPDRONE_BACKUP_DIR` to a protected external disk and `LOOKUPDRONE_BACKUP_RETENTION_DAYS` to change those defaults. Copy completed backups to another device or trusted remote backup service; a second copy on the same disk does not protect against disk failure. Check a dump with `pg_restore --list <backup.dump>`. Restore to a separate empty database first and verify it before pointing the app at it.

After updating the app to a version that adds prediction snapshots or capture retry identifiers, apply the additive schema changes to the intended database:

```sh
npm run db:push
```

Back up first and review the schema prompt. Do not run this against production until the intended database is confirmed.

### Offline photo uploads

When an image or recording cannot reach the app server, the browser stores it in IndexedDB for the signed-in account and retries when the connection returns. The pending banner clears after the server confirms receipt. Keep the same browser profile and do not clear site data before the queue empties. Detection itself still needs a reachable model server; an offline observation photo may need a new scan after synchronization.

### System status

Open **Settings → System status** to check database, model server, Raspberry Pi stream and drone heartbeat. The drone link becomes stale after 45 seconds without telemetry. On the Pi, `gps_sender.py` prints GPS fix and transmission state, retries failed posts with a bounded backoff, and prints when the link recovers.

For API contracts, database tables, model replacement, tests and version-control guidance, see [docs/maintenance.md](docs/maintenance.md).
