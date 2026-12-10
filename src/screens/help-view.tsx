"use client";

type Qa = { q: string; a: string };
const GROUPS: { title: string; items: Qa[] }[] = [
  {
    title: "Getting started",
    items: [
      { q: "How do I use this dashboard?", a: "1) Log in. 2) Choose Start Monitoring and select a field and crop. 3) Confirm your readiness checks and open the live camera. 4) Hold a leaf steady in good light. Detected frames are saved periodically while the live view is open." },
      { q: "What does each page do?", a: "Dashboard: a summary of your farm. Start Monitoring: prepare for a crop check and open the live camera. Crop health: recent crop results. Monitoring history: past scans and saved captures. Settings: account, appearance, and help." },
    ],
  },
  {
    title: "Live view and camera",
    items: [
      { q: "How do I see my camera?", a: "Open Drone live view. If your Raspberry Pi camera is connected, it opens by itself. If it is off, press “Turn on Raspberry Pi camera”. If there is no Pi camera, the view uses the camera of the phone or laptop you are using and asks for permission the first time. Press “Turn on camera” if it is off. When both are available, a link under the button switches between them. If the device has more than one camera, a Camera menu lets you choose. The view is always a real camera. There is no sample picture." },
      { q: "Do I need to set up the camera or the model?", a: "No. There are no camera or model settings to fill in. The live view connects to its camera by itself and sends a picture to the detection model about every 2 seconds while it is on. If detection is not working, the note under the live view says so. In that case, ask the person who manages this system." },
      { q: "How do I take a photo or record a clip?", a: "When the camera and detection model are connected, detected frames are saved automatically at most every 30 seconds while the live view is open. Find saved photos in Monitoring history under Saved captures." },
      { q: "How do I get a good scan?", a: "Point the camera at one clear leaf. Hold it steady in good daylight and avoid strong shadows. Select the correct crop in monitoring setup before starting." },
      { q: "How do I save a crop observation?", a: "When the camera and model are connected, detected frames are saved automatically at most every 30 seconds while the live view is open. Check Monitoring history for the image and any classifiable results." },
      { q: "Why is the camera slow, frozen, or not showing?", a: "Check these in order: 1) Is the Raspberry Pi turned on and has enough power? 2) Is your phone or laptop on the same network as the Pi? 3) Press “Turn on Raspberry Pi camera”. 4) Refresh the page. If it still does not work, ask the person who manages this system to check the Pi." },
      { q: "Why are there no boxes on the camera?", a: "Boxes appear only when the connected model returns a result. Point the camera at a clear leaf, use good light, and hold it steady. Check the note below the live view if detection is unavailable." },
      { q: "Why does a leaf say Unknown?", a: "Unknown means the model is not sure enough about what it sees. Move closer, hold the camera steady, use better light, and make sure the crop selected in setup matches the plant." },
      { q: "What does detection confidence change?", a: "It sets the minimum model confidence for showing a crop finding. Raise it if you see many incorrect results; lower it if clear leaves are being missed. Lower values can also increase mistakes, so compare changes with plants confirmed by a local agricultural technician." },
      { q: "What does the crop selector in the live view do?", a: "Select the crop in monitoring setup before opening the live view. The detector uses that selection to filter results." },
    ],
  },
  {
    title: "Map and GPS",
    items: [
      { q: "How is the location saved with a scan?", a: "The GPS on the Raspberry Pi gives the position. When a scan has a GPS point, the dashboard saves it with the scan and shows it on the field map in Crop health. You do not need to type any location." },
      { q: "Why is there no GPS point?", a: "A scan is saved without a point when the GPS has no fix. This is on purpose, so a wrong position never reaches your map. Take the Pi outside with a clear view of the sky and wait a few minutes. The first fix can take a while. Trees, roofs, and walls make it slower." },
      { q: "How accurate is the GPS?", a: "A normal GPS module is about 2 to 5 meters in open sky. It tells you which part of the field the scan came from, not which exact plant." },
      { q: "Does the map work without internet?", a: "The map can use saved offline map pieces for the farm area, so it can still show when there is no internet. Outside that saved area, the map may be empty. If the map is blank, check that you are inside the saved area." },
    ],
  },
  {
    title: "Monitoring history",
    items: [
      { q: "What do the risk levels mean?", a: "Risk is the share of scans that are not healthy (wilting, disease, or pest). 0–10% is low, above 10–25% is moderate, above 25% is high. These levels are a simple rule for this study, not official farming advice." },
      { q: "How do I delete scan records?", a: "In Monitoring history, use the Scan history tab to delete one record or select several. Confirm the deletion; deleted records cannot be recovered." },
      { q: "How do I export my records?", a: "In Monitoring history, open Scan history and press Export CSV to save the records matching your search and filters." },
      { q: "How do I print a farm monitoring report?", a: "Open Monitoring history, select the report range, and press Print / save PDF." },
    ],
  },
  {
    title: "Account and settings",
    items: [
      { q: "How do I change my password?", a: "Go to Settings → Account → Password. Type your current password, then your new password, and press save. This is available only after you create an account, not on the demo farm." },
      { q: "How do I make a new offline recovery code?", a: "Go to Settings → Account → Offline recovery code and press Generate recovery code. The code is shown only once, so write it down or save it somewhere safe. A new code makes the old one stop working." },
      { q: "How do I switch between Light and Dark mode?", a: "Go to Settings → Account and use the Appearance buttons, Light or Dark. Choose the one that is easiest on your eyes." },
      { q: "I forgot my password.", a: "On the log-in page, press “Forgot password?”. If the farm has internet and email recovery is set up, enter your recovery email and follow the link. If not, press “Use offline recovery code” and enter the code you saved when you created the account. If you are still logged in, you can change your password or make a new recovery code in Settings → Account." },
      { q: "Is the demo farm real?", a: "No. The demo farm uses made-up scan history so you can explore the charts. A new account starts empty and only shows your own scans." },
    ],
  },
  {
    title: "Troubleshooting",
    items: [
      { q: "The page does not open.", a: "Check that the Raspberry Pi is turned on and that your phone or laptop is on the same network. Then refresh the page. If it still does not open, ask the person who manages this system to check that the dashboard is running on the Pi." },
      { q: "Detection is off or says it is not available.", a: "The note under the live view tells you why. The model may not be connected or may not be answering. Automatic capture requires a working camera and model. Ask the system manager to check them." },
      { q: "Who do I ask for help?", a: "Open Settings and check System status first. It shows whether the database, model service, Raspberry Pi stream, and drone link are connected or stale. Then ask the system manager for help and tell them which component is unavailable." },
    ],
  },
  {
    title: "About this system",
    items: [
      { q: "What is this system for?", a: "It is a drone-based plant health monitoring system. A camera on the Raspberry Pi looks at crop leaves, a machine-learning model checks if they look healthy, wilting, diseased, or pest-affected, and the dashboard saves the results with a location. It currently covers three crops: Bitter gourd (Ampalaya), Chili (Sili), and Tomato (Kamatis)." },
      { q: "What are the limits of this system?", a: "Detection results are model estimates, not confirmed diagnoses or official farming advice. Lighting, image quality and GPS limitations can affect results. Ask a local agricultural technician to confirm findings before treatment." },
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
