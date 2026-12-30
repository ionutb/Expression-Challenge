// Reads the movements of a face on the device, with MediaPipe Face Landmarker.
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

/** Keeps only the movements that matter, rounded, for logs and copied results. */
export function compactShapes(shapes, minimum = 0.05) {
  return Object.fromEntries(Object.entries(shapes)
    .filter(([, value]) => value >= minimum)
    .map(([name, value]) => [name, Number(value.toFixed(2))]));
}
