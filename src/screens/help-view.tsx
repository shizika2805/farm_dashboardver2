"use client";

type Qa = { q: string; a: string };
const GROUPS: { title: string; items: Qa[] }[] = [
  {
    title: "Getting Started",
    items: [
      { q: "How do I start monitoring?", a: "Choose Start Monitoring. First select a field and crop. Next confirm that the operator is present and the drone has been physically inspected. Finally review your selection and open the live camera. The three steps appear one at a time." },
      { q: "What do the readiness checks mean?", a: "The app checks for a working Raspberry Pi camera stream. GPS fix and direct drone connection cannot currently be verified by the app, even if coordinates are received. You can open the camera after confirming the two manual checks, but check the equipment and flight safety separately before flying." },
      { q: "What does each page show?", a: "Dashboard shows a farm summary and recent observations. Start Monitoring opens the setup and live view. Track Field opens the field map. Crop Health summarizes recorded classifications by crop. Monitoring History contains the report, scan records and saved captures. Settings contains your account and Help Centre." },
      { q: "Is the demo farm real?", a: "No. The demo uses sample scan history to show how the app works. Create an account to keep your own farm data." },
    ],
  },
  {
    title: "Live Camera And Automatic Capture",
    items: [
      { q: "How do I open the camera?", a: "Complete Start Monitoring and choose Open Live Camera. A configured Raspberry Pi stream or your phone or laptop camera can be used. Allow camera permission if prompted. If the camera is off, use the turn-on button; available alternatives appear below it." },
      { q: "How are photos and observations saved?", a: "Keep the live view open with the camera and detection model connected. When a detection is visible, a frame is automatically saved at most once every 30 seconds. Classifiable results are linked to the photo. There is no manual Capture, Record or Save Observation button." },
      { q: "Why was a photo saved without a scan result?", a: "The image is saved before its classification finishes. If the model is unavailable or uncertain, the photo may be in Saved Captures without a classifiable scan. Review the plant in the field." },
      { q: "How do I get a clearer result?", a: "Select the correct crop during setup, then point the camera at a clear leaf in good light. Hold it steady and avoid strong shadows. Boxes appear only when the model returns a detection." },
      { q: "Can I enlarge the camera and map?", a: "Yes. Use the full-view button on the camera or the fullscreen button on the field map. Use the same control to return to the normal view." },
      { q: "Why is the camera or detection unavailable?", a: "Check the camera message, camera permission and network connection. The Raspberry Pi, camera stream and detection model must be running and reachable. If the problem continues, ask the system manager for help." },
    ],
  },
  {
    title: "Results And Confidence",
    items: [
      { q: "What do the classifications mean?", a: "The model can report healthy, wilting, disease, pest or an unclear result. Crop Health shows the proportions of recorded classifications for each crop; it is not a prediction or proof of the condition of the whole field." },
      { q: "What does the confidence percentage mean?", a: "It is the model's score for its finding: a higher score means the model supports that finding more strongly. It is not a guarantee that the finding is correct or a confirmed diagnosis." },
      { q: "How do I change the minimum confidence?", a: "In Settings, find Detection Confidence and adjust the minimum from 10% to 99%, then save. The default is 75%; your account may have a different setting. Higher values can hide uncertain findings but miss real problems; lower values can show more mistakes. The demo cannot save this setting." },
      { q: "What does Unknown or Unclear mean?", a: "The model could not make a sufficiently confident classification. Check the selected crop, lighting and camera view, then inspect the plant in person." },
      { q: "Are the causes and recommendations a diagnosis?", a: "No. Scan Details provides possible causes, general recommendations and references for further reading. Similar symptoms can have different causes. Ask a local agricultural technician or diagnostic laboratory to confirm the problem before treatment." },
    ],
  },
  {
    title: "Monitoring History And Field Map",
    items: [
      { q: "How do I review a scan?", a: "Open Monitoring History and select a row in Scan History. Scan Details shows the image if one was saved and is available, the finding, possible causes, confidence, coordinates when available, recommendations and references." },
      { q: "How do I see where a crop was found?", a: "In Scan Details, select the coordinates under Field Tracker to open the map at that scan's location. If no coordinates were saved, the location is unavailable. Open Track Field from the navigation to see the field map without starting the camera. The map is also available in the live view." },
      { q: "How reliable is the location?", a: "A camera observation uses recent coordinates reported by the farm's drone when available; it does not use the phone's location. The app cannot verify GPS fix time or accuracy, so the point is an approximate reported location, not proof of the exact plant position." },
      { q: "Where are saved photos?", a: "Open Monitoring History and choose Saved Captures. Select a photo to view, download or delete it. Older scans or device-reported results may not have a linked image." },
      { q: "How do I search, export or delete records?", a: "In Scan History, use the search, crop, classification and date filters. Export CSV downloads the matching records. Use a row's delete button or select records and confirm deletion. Deletion cannot be undone." },
      { q: "How do I print the monitoring report?", a: "Open Monitoring History, select a report range and choose Print / Save PDF. The report summarizes recorded observations in that period; days without scans are not counted as healthy." },
    ],
  },
  {
    title: "Offline Use",
    items: [
      { q: "Can I open the app without internet?", a: "First open the app over HTTPS, sign in and wait for your farm data to load. On the same device and browser, the app can then reopen the last loaded dashboard and history when the server is unavailable. Cached information may be out of date or incomplete. Saved images, login and account changes require the farm server." },
      { q: "Can I monitor without internet?", a: "Yes, if the dashboard server, database, camera and model are running and reachable on the local farm network. Cached app access alone cannot run detection. A phone camera and app installation normally require a trusted HTTPS connection." },
      { q: "What happens to a photo that cannot be uploaded?", a: "A failed observation upload may be kept on this device and retried when the server becomes reachable. Keep the same browser profile and do not clear site data while items are pending. The photo may still need classification." },
      { q: "Does the map work offline?", a: "A saved coordinate can be shown as a marker, but map imagery requires an online map service or a running local tile server with coverage of the area. The background may be blank when neither is available." },
    ],
  },
  {
    title: "Account And Help",
    items: [
      { q: "How do I change my profile or password?", a: "Open Settings → Account. Edit your profile and save it, or enter your current and new password in the Password section. Password changes require a real account and a reachable server." },
      { q: "How do I use a recovery code?", a: "Save the recovery code shown when creating an account, or generate a new one in Settings → Account. A new code replaces the old one. On the login page choose Forgot Password, then Use Offline Recovery Code. The farm server and database must still be reachable; internet is not required for the code." },
      { q: "Can I recover my password by email?", a: "Choose Forgot Password on the login page and enter your recovery email. Email recovery works only if the system manager has configured it and internet is available. Otherwise use your recovery code or contact the system manager." },
      { q: "How do I switch Light and Dark mode?", a: "Use the appearance options in Settings or the Light Mode / Dark Mode control in the navigation." },
      { q: "Who can help if something is not working?", a: "Check the message shown on the screen and contact the person who manages the system. Tell them what you were trying to do and what the message says." },
    ],
  },
];

export function HelpView() {
  return (
    <div className="stack">
      {GROUPS.map(group => (
        <section className="panel faq" key={group.title}>
          <div className="panel-heading"><h2>{group.title}</h2></div>
          {group.items.map(item => <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>)}
        </section>
      ))}
    </div>
  );
}
