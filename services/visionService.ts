import { FilesetResolver, GestureRecognizer } from "@mediapipe/tasks-vision";
import { HandGesture } from "../types";

let gestureRecognizer: GestureRecognizer | null = null;
let lastVideoTime = -1;

export const initializeGestureRecognizer = async () => {
  if (gestureRecognizer) return;

  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
  );

  gestureRecognizer = await GestureRecognizer.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    numHands: 1,
  });
};

export const predictGesture = (video: HTMLVideoElement): HandGesture => {
  if (!gestureRecognizer) return { gesture: "None", x: 0.5, y: 0.5 };

  let gesture = "None";
  let x = 0.5;
  let y = 0.5;

  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const results = gestureRecognizer.recognizeForVideo(video, Date.now());

    if (results.gestures.length > 0) {
      const topGesture = results.gestures[0][0];
      gesture = topGesture.categoryName;
      
      if (results.landmarks && results.landmarks[0]) {
        const landmarks = results.landmarks[0];
        
        // Average position of the hand (using wrist and middle finger tip)
        const wrist = landmarks[0];
        const middleTip = landmarks[12];
        x = 1 - (wrist.x + middleTip.x) / 2; // Mirror effect
        y = (wrist.y + middleTip.y) / 2;

        // Custom "Pinch" Detection (Two fingers closed)
        // Calculate distance between Thumb Tip (4) and Index Tip (8)
        const thumbTip = landmarks[4];
        const indexTip = landmarks[8];
        const distance = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);

        // Threshold for pinch (experimentally around 0.05 in normalized coords)
        if (distance < 0.05) {
          gesture = "Pinch";
        }
      }
    }
  }

  return { gesture, x, y };
};
