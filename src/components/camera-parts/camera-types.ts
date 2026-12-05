// Which camera is in use: none, this device's camera, or the Raspberry Pi stream.
export type Mode = "off" | "device" | "pi";

// One frame from the camera (a video or a picture) and its size.
export interface FrameSource {
  el: CanvasImageSource;
  w: number;
  h: number;
}

// Shows a small message to the farmer.
export type Toast = (message: string, error?: boolean) => void;