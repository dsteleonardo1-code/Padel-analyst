import { torsoBox, racketPoints, bodyShape, type Keypoint } from "./poseGeom";
import { torsoHistogram } from "./appearance";
import { netSide, type NetLine } from "./netLine";
import type { PersonDet } from "./playerTrack";

/**
 * MoveNet MultiPose Lightning.
 * Code and weights: Apache-2.0, Google LLC.
 * https://github.com/tensorflow/tfjs-models/blob/master/LICENSE
 * https://tfhub.dev/google/tfjs-model/movenet/multipose/lightning/1
 *
 * The TF Hub graph declares about 18 MB of uncompressed float32 weights and is fetched
 * the first time an analysis runs. Frames stay on the phone.
 * Official WebGL speed, not re-measured on a phone here: 24 FPS on an iPhone 12, 8 FPS on a Pixel 5.
 * How many people are in the frame does not change that cost.
 * https://github.com/tensorflow/tfjs-models/blob/master/pose-detection/src/movenet/README.md
 */
export const POSE_MODEL = {
  name: "MoveNet MultiPose Lightning",
  license: "Apache-2.0",
  holder: "Google LLC",
  weightsMb: 18,
  maxPeople: 6,
  phoneFps: { iphone12: 24, pixel5: 8 },
};

export interface PoseSource {
  detect(canvas: HTMLCanvasElement): Promise<Array<{ score: number; keypoints: Keypoint[] }>>;
  close(): void;
}

export async function loadMoveNet(): Promise<PoseSource> {
  const tf = await import("@tensorflow/tfjs-core");
  await import("@tensorflow/tfjs-converter");
  await import("@tensorflow/tfjs-backend-webgl");
  const poseDetection = await import("@tensorflow-models/pose-detection");
  await tf.setBackend("webgl");
  await tf.ready();
  const detector = await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, {
    modelType: poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING,
    enableTracking: false,
    multiPoseMaxDimension: 256,
  });
  return {
    async detect(canvas: HTMLCanvasElement) {
      const poses = await detector.estimatePoses(canvas, { maxPoses: 6, flipHorizontal: false });
      return poses.map((pose) => ({
        score: pose.score ?? 0,
        keypoints: (pose.keypoints ?? []).map((point) => ({
          name: point.name ?? "",
          x: canvas.width > 0 ? point.x / canvas.width : 0,
          y: canvas.height > 0 ? point.y / canvas.height : 0,
          score: point.score ?? 0,
        })),
      }));
    },
    close() {
      detector.dispose();
    },
  };
}

export function detectionFromPose(
  pose: { score: number; keypoints: Keypoint[] },
  frame: Uint8ClampedArray,
  width: number,
  height: number,
  line: NetLine | null,
): PersonDet | null {
  const box = torsoBox(pose.keypoints);
  if (!box || pose.score < 0.15) return null;
  const hip = pose.keypoints.find((point) => point.name === "left_hip" && point.score >= 0.25)
    ?? pose.keypoints.find((point) => point.name === "right_hip" && point.score >= 0.25);
  const anchor = hip ?? { x: box.x, y: box.y };
  return {
    score: pose.score,
    box,
    hist: torsoHistogram(frame, width, height, box),
    shape: bodyShape(pose.keypoints),
    wrists: racketPoints(pose.keypoints),
    side: line ? netSide(line, anchor) : 0,
  };
}
