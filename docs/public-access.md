# Public and local access

The app is a Next.js server backed by PostgreSQL; pushing code to GitHub alone does not publish a website. A persistent public HTTPS address requires a hosting account, a deployed app, a durable database, and optionally a domain. The Arena preview is temporary and is not a production address. Never enable `ARENA_PREVIEW_ALLOW_DEMO` on a public deployment: it is intended only for a controlled preview.

Before launch, the system owner should:

1. Choose a host that supports Next.js server routes and long-lived camera streams, provision a private PostgreSQL database, and back it up. Configure environment variables securely in the host's secret manager using `.env.example` as a reference. Never commit secrets. Apply and review the schema only against the intended database after a backup.
2. Provide a stable HTTPS domain, set the appropriate public app origin for password recovery, and verify login, session cookies and recovery. Email recovery requires its separately configured service.
3. Run the detection model and Raspberry Pi camera where the dashboard server can reach them. `localhost` in server configuration refers to the host running the dashboard, not a remote Pi or the farmer's phone. Do not expose unauthenticated camera, model, database or device-control services to the internet. Use authenticated private networking and have a system administrator review security before publishing.
4. Test the real camera, model, GPS, auto capture, history, privacy and backups. External hosting may not support the app's streaming routes without an appropriate server/network setup. GPS and basemap data need their own available hardware or services.
5. To work without internet, keep the dashboard server, database, model, camera and GPS reachable on the same local network. A public URL alone does not make cloud services available offline. Cached browser data is read-only and can be incomplete; see `README.md` and `GUIDE.md`.

The interface responds to available screen width instead of identifying a device model. Test the final deployment on real phones and tablets with their browsers and with the camera/GPS hardware before field use. HTTPS is normally required for browser camera permissions and service-worker installation on phones.
