// Reads the movements of a face on the device, with MediaPipe Face Landmarker.
import { toMoves } from './faceMoves.js';

let landmarkerPromise;

export function loadFaceDetector() {
  landmarkerPromise ??= (async () => {
    const { FilesetResolver, FaceLandmarker } = await import('/vendor/mediapipe/vision_bundle.mjs');
    const vision = await FilesetResolver.forVisionTasks('/vendor/mediapipe/wasm');
    return FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: '/models/face_landmarker.task' },
      runningMode: 'IMAGE',
      numFaces: 1,
      outputFaceBlendshapes: true
    });
  })().catch(error => {
    landmarkerPromise = null;
    throw error;
  });
  return landmarkerPromise;
}

/** @returns object of blendshape name → 0–1 value, or null when there is no face */
export async function readFace(source) {
  const face = (await loadFaceDetector()).detect(source).faceBlendshapes[0];
  return face ? Object.fromEntries(face.categories.map(item => [item.categoryName, item.score])) : null;
}

/** The same for an image file. */
export async function readPhoto(image) {
  const bitmap = await createImageBitmap(image);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return readFace(canvas);
}

/** @returns the movements the judges grade (0–100), or null when no face was found or the reading failed */
export async function measureMoves(image) {
  try {
    const slow = new Promise((_, reject) => setTimeout(() => reject(new Error('Face reading took too long')), 15_000));
    const shapes = await Promise.race([readPhoto(image), slow]);
    return shapes && toMoves(shapes);
  } catch (error) {
    console.warn('Face not measured on this device:', error);
    return null;
  }
}

/** Keeps only the movements that matter, rounded, for logs and copied results. */
export function compactShapes(shapes, minimum = 0.05) {
  return Object.fromEntries(Object.entries(shapes)
    .filter(([, value]) => value >= minimum)
    .map(([name, value]) => [name, Number(value.toFixed(2))]));
}
