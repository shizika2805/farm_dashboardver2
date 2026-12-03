"use client";

type Qa = { q: string; a: string };
const GROUPS: { title: string; items: Qa[] }[] = [
  {
    title: "Getting started",
    items: [
      { q: "How do I use this dashboard?", a: "1) Log in. 2) Start with Crop monitoring on the dashboard to review recent observations. 3) Open Drone live view and choose the crop you are checking. 4) Hold the camera steady over one clear leaf and wait for the result. 5) Press Save observation to add the result to crop health and history. The 7-day outlook is a scan-trend estimate." },
      { q: "What does each page do?", a: "Dashboard: a quick summary of your farm. Drone live view: the camera, Capture, and Record. Crop health: how each crop is doing, the field map, and what the risk levels mean. History & predictions: past scans, the graph, the 7-day outlook, and saved photos and videos. Settings: your account, password, light or dark mode, and this Help page." },
    ],
  },
  {
    title: "Live view and camera",
    items: [
      { q: "How do I see my camera?", a: "Open Drone live view. If your Raspberry Pi camera is connected, it opens by itself. If it is off, press “Turn on Raspberry Pi camera”. If there is no Pi camera, the view uses the camera of the phone or laptop you are using and asks for permission the first time. Press “Turn on camera” if it is off. When both are available, a link under the button switches between them. If the device has more than one camera, a Camera menu lets you choose. The view is always a real camera. There is no sample picture." },
      { q: "Do I need to set up the camera or the model?", a: "No. There are no camera or model settings to fill in. The live view connects to its camera by itself and sends a picture to the detection model about every 2 seconds while it is on. If detection is not working, the note under the live view says so. In that case, ask the person who manages this system." },
      { q: "How do I take a photo or record a clip?", a: "In Drone live view, turn the camera on first. Press Capture to save a photo. Press Record to start a short video, and press Stop to end it. A recording stops by itself after 15 seconds. Saved photos and videos are in History & predictions, in the Saved captures tab. You can open them there to download or delete them." },
      { q: "How do I get a good scan?", a: "Point the camera at one clear leaf. Hold it steady for a few seconds. Use good daylight and avoid strong shadows. Stay close enough that the leaf fills a good part of the picture, but not so close that it is blurry. Pick the right crop in the crop selector before you scan." },
      { q: "How do I save a crop observation?", a: "Live detection shows results as you move the camera, but it does not save every repeated frame. Point at one plant or leaf, wait for a clear result, hold it steady, then press Save observation once. The photo is saved in History even if the model is unavailable or unsure. Classifiable results also appear in Crop health and Scan history. If your connection is down, the photo stays on this device and syncs later; keep the same browser profile until the pending upload banner clears." },
      { q: "Why is the camera slow, frozen, or not showing?", a: "Check these in order: 1) Is the Raspberry Pi turned on and has enough power? 2) Is your phone or laptop on the same network as the Pi? 3) Press “Turn on Raspberry Pi camera”. 4) Refresh the page. If it still does not work, ask the person who manages this system to check the Pi." },
      { q: "Why are there no boxes on the camera?", a: "Boxes show only when the model gives a result. Point the camera at one clear leaf, hold it steady, and use good light. Results the model is not sure about are shown as Unknown. The note under the live view tells you if detection is on. The camera, Capture, and Record work either way." },
      { q: "Why does a leaf say Unknown?", a: "Unknown means the model is not sure enough about what it sees. Move closer, hold the camera steady, use better light, and make sure the crop selector matches the plant. Other plants and objects are also shown as Unknown." },
      { q: "What does detection confidence change?", a: "It sets the minimum model confidence for showing a crop finding. Raise it if you see many incorrect results; lower it if clear leaves are being missed. Lower values can also increase mistakes, so compare changes with plants confirmed by a local agricultural technician." },
      { q: "What does the crop selector in the live view do?", a: "It tells the detector which crop to look for. If you pick Tomato, only tomato is labelled; other crops and objects are shown as Unknown. Results the model is not sure about are also Unknown." },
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
    title: "History and predictions",
    items: [
      { q: "What do the risk levels mean?", a: "Risk is the share of scans that are not healthy (wilting, disease, or pest). 0–10% is low, above 10–25% is moderate, above 25% is high. These levels are a simple rule for this study, not official farming advice." },
      { q: "How do I read the history graph?", a: "The graph shows how many observations were affected over time. The up and down levels are Low, Moderate, and High risk. The solid part is what was really scanned. The dashed part is the estimate for the next 7 days. Each crop has its own line. Use the range menu to see the last 30 days, 60 days, or 3 months." },
      { q: "How is the 7-day trend estimate made?", a: "It draws a straight trend line through your recent scan results for each crop and extends it across 7 days. It needs at least 7 different days of scans. It is only a trend estimate, not a weather-based or tested disease forecast. History shows a comparison with later scan results after saved forecasts have real outcomes to compare." },
      { q: "How do I pick the prediction start date?", a: "In History & predictions, press the date under “Prediction starts”. A small calendar opens. Choose a day from tomorrow up to 30 days ahead. The 7-day outlook shows the 7 days from that start date." },
      { q: "How do I delete scan records?", a: "In History & predictions, open the Scan history tab. Press the trash icon on a row to delete one record. To delete many, tick the boxes and press Delete selected. The box in the table header selects the whole page. The dashboard always asks you to confirm first. Deleted records cannot be brought back, and the graph and the 7-day outlook change because they are made from your scans." },
      { q: "How do I export my records?", a: "In History & predictions, open the Scan history tab and press Export CSV. It saves a spreadsheet file with the records that match your search and filter. You can open it in Excel or Google Sheets." },
      { q: "How do I print a farm monitoring report?", a: "Open History & predictions and use the range menu to choose the last 30 days, 60 days, or 3 months. The Farm monitoring report summarizes scan coverage, crop results, unclear scans, GPS records, and suggested checks. Press Print / save PDF, then choose a printer or Save as PDF. The 7-day line is only a trend estimate from past scans; it is not a weather-based disease forecast." },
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
      { q: "Detection is off or says it is not available.", a: "The note under the live view tells you why. Usually the model is not connected yet or the model server is not answering. The camera, Capture, and Record still work. Ask the person who manages this system to check the model server." },
      { q: "Who do I ask for help?", a: "Open Settings and check System status first. It shows whether the database, model service, Raspberry Pi stream, and drone link are connected or stale. Then ask the system manager for help and tell them which component is unavailable." },
    ],
  },
  {
    title: "About this system",
    items: [
      { q: "What is this system for?", a: "It is a drone-based plant health monitoring system. A camera on the Raspberry Pi looks at crop leaves, a machine-learning model checks if they look healthy, wilting, diseased, or pest-affected, and the dashboard saves the results with a location. It currently covers three crops: Bitter gourd (Ampalaya), Chili (Sili), and Tomato (Kamatis)." },
      { q: "What are the limits of this system?", a: "The results and the 7-day outlook are estimates from a simple model made for this study. They are not official farming advice and not a tested disease forecast. GPS is only accurate to a few meters, and lighting or a blurry leaf can change the result. Ask a local agronomist to confirm before you treat your crops." },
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
