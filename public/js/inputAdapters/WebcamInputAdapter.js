import { BaseInputAdapter } from './BaseInputAdapter.js';
import { isPhoneApp } from '../phone.js';

const GESTURE_PROMPT = 'Ridică palma lângă o mânuță!';
// Same condition as the portrait layout in studio.css, where the camera fills the screen until the photo is taken.
const PORTRAIT = '(max-aspect-ratio: 3/4)';
const HOLD_MS = 450;
// A few missed frames must not restart the hold.
const HOLD_GRACE_MS = 400;
const HAND_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12.5V6.2a1.3 1.3 0 0 1 2.6 0V11V4a1.3 1.3 0 0 1 2.6 0v7V4.8a1.3 1.3 0 0 1 2.6 0V11.500V7.200a1.300 1.300 0 0 1 2.600 0V15.500c0 3.500-2.300 6-5.600 6c-2.700 0-4.100-1.300-5.300-3.300L3.700 14.300c-.9-1.500.9-2.800 2.100-1.600z"/></svg>';

export class WebcamInputAdapter extends BaseInputAdapter {
  #root = null;
  #stream = null;
  #file = null;
  #previewUrl = null;
  #video = null;
  #handLandmarker = null;
  #handLandmarkerPromise = null;
  #gestureEnabled = false;
  #gestureFrame = 0;
  #gestureHoldStarted = null;
  #lastRaisedAt = 0;
  #lastGestureCheck = 0;
  #captureCountdownTimer = null;
  #paused = false;
  #suspended = false;

  get mode() { return 'webcam'; }
  get image() { return this.#file; }
  get previewUrl() { return this.#previewUrl; }

  mount(container) {
    this.#root = container;
    this.#suspended = false;
    const captured = Boolean(this.#file && this.#previewUrl);
    container.innerHTML = `
      <div class="camera-adapter">
        <div class="studio-frame"><div class="studio-screen camera-stage">
          <video class="camera-video ${captured ? 'hidden' : ''}" autoplay muted playsinline aria-label="Previzualizare cameră"></video>
          <img class="camera-captured ${captured ? '' : 'hidden'}" alt="Fotografia capturată">
          <div class="camera-placeholder ${captured ? 'hidden' : ''}"><strong>Se pornește camera…</strong></div>
          <div class="gesture-hints" aria-hidden="true" hidden><span class="gesture-hint">${HAND_ICON}</span><span class="gesture-hint">${HAND_ICON}</span></div>
          <div class="gesture-countdown" hidden aria-live="assertive" role="status"><strong>3</strong><small>Pregătește-ți grimasa!</small></div>
          <p class="camera-status ${captured ? 'hidden' : ''}" role="status" aria-live="polite"></p>
        </div></div>
        <div class="camera-controls ${captured ? 'hidden' : ''}">
          <label class="gesture-option"><input class="gesture-toggle" type="checkbox" checked><span class="gesture-switch" aria-hidden="true"></span><span>Fotografiază ridicând mâna</span></label>
          <button type="button" class="button primary camera-capture">Fă fotografia <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></button>
        </div>
      </div>`;
    this.#video = container.querySelector('.camera-video');
    if (captured) {
      container.querySelector('.camera-captured').src = this.#previewUrl;
      return;
    }
    container.querySelector('.camera-capture').addEventListener('click', () => this.#captureFromButton());
    container.querySelector('.gesture-toggle').addEventListener('change', event => {
      void this.#setGestureEnabled(event.target.checked);
    });
    void this.#startCamera();
    void this.#setGestureEnabled(true);
  }

  // While paused, the camera stays ready but a raised hand does not start the countdown.
  setPaused(paused) {
    this.#paused = Boolean(paused);
    this.#gestureHoldStarted = null;
    this.#updateShooting();
  }

  // The app went to the background: let go of the camera, and drop a countdown nobody can see.
  suspend() {
    this.#suspended = true;
    this.#stopGestureLoop();
    this.#cancelCaptureCountdown();
    this.#stopStream();
    this.#updateShooting();
  }

  // Also runs after the player allowed the camera in the phone's settings.
  resume() {
    if (!this.#suspended) return;
    this.#suspended = false;
    if (!this.#root?.isConnected || this.#file) return;
    void this.#startCamera();
    if (this.#root.querySelector('.gesture-toggle')?.checked) void this.#setGestureEnabled(true);
  }

  // Marks the time from the end of the story to the photo. Without a working camera the normal screen stays.
  #updateShooting() {
    const live = Boolean(this.#stream && this.#video?.videoWidth) && !this.#file && !this.#paused;
    this.#root?.querySelector('.camera-adapter')?.classList.toggle('is-shooting', live);
  }

  async #startCamera() {
    const video = this.#video;
    const status = this.#root?.querySelector('.camera-status');
    if (!video || !status) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      status.textContent = 'Camera nu este disponibilă în acest browser. Deschide aplicația pe localhost sau folosește ?input=file pentru test.';
      return;
    }
    try {
      const stream = this.#stream || await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      if (this.#video !== video || this.#suspended) {
        if (stream !== this.#stream) stream.getTracks().forEach(track => track.stop());
        return;
      }
      this.#stream = stream;
      video.srcObject = stream;
      await video.play();
      this.#root?.querySelector('.camera-placeholder')?.classList.add('hidden');
      this.#updateShooting();
      if (!this.#gestureEnabled) status.textContent = 'Ești gata? Apasă butonul sau ridică mâna pentru a fotografia.';
    } catch (error) {
      if (this.#video !== video) return;
      const message = error?.name === 'NotAllowedError'
        ? isPhoneApp()
          ? 'Jocul are nevoie de cameră. Permite-o din Setări → Aplicații → Expression Challenge → Permisiuni, apoi revino aici.'
          : 'Permite accesul la cameră în browser pentru a continua.'
        : error?.name === 'NotFoundError'
          ? 'Nu am găsit o cameră conectată. Poți folosi ?input=file pentru test.'
          : 'Nu am putut porni camera. Verifică permisiunile sau încearcă ?input=file.';
      status.textContent = message;
      this.#root?.querySelector('.camera-placeholder strong')?.replaceChildren(document.createTextNode('Camera nu a pornit'));
    }
  }

  async #loadHandLandmarker() {
    if (this.#handLandmarker) return this.#handLandmarker;
    if (!this.#handLandmarkerPromise) {
      this.#handLandmarkerPromise = (async () => {
        const { FilesetResolver, HandLandmarker } = await import('/vendor/mediapipe/vision_bundle.mjs');
        const vision = await FilesetResolver.forVisionTasks('/vendor/mediapipe/wasm');
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: '/models/hand_landmarker.task' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5
        });
        if (!this.#root) {
          landmarker.close();
          return null;
        }
        this.#handLandmarker = landmarker;
        return landmarker;
      })().catch(error => {
        this.#handLandmarkerPromise = null;
        throw error;
      });
    }
    return this.#handLandmarkerPromise;
  }

  async #setGestureEnabled(enabled) {
    this.#gestureEnabled = enabled;
    this.#gestureHoldStarted = null;
    const status = this.#root?.querySelector('.camera-status');
    if (!enabled) {
      this.#stopGestureLoop();
      this.#cancelCaptureCountdown();
      if (status) status.textContent = 'Detecția gestului este oprită. Poți folosi butonul pentru fotografie.';
      return;
    }
    if (status) status.textContent = 'Se încarcă detecția locală a mâinii…';
    try {
      const landmarker = await this.#loadHandLandmarker();
      if (!this.#gestureEnabled || !landmarker) return;
      if (status) status.textContent = GESTURE_PROMPT;
      this.#showGestureHints(true);
      this.#lastGestureCheck = 0;
      this.#gestureFrame = requestAnimationFrame(time => this.#checkRaisedHand(time));
    } catch (error) {
      if (!this.#gestureEnabled) return;
      this.#gestureEnabled = false;
      const toggle = this.#root?.querySelector('.gesture-toggle');
      if (toggle) toggle.checked = false;
      if (status) status.textContent = 'Detecția gestului nu a pornit. Poți fotografia în continuare cu butonul.';
    }
  }

  #stopGestureLoop() {
    if (this.#gestureFrame) cancelAnimationFrame(this.#gestureFrame);
    this.#gestureFrame = 0;
    this.#gestureHoldStarted = null;
    this.#showGestureHints(false);
  }

  #showGestureHints(visible) {
    const hints = this.#root?.querySelector('.gesture-hints');
    if (hints) hints.hidden = !visible;
    this.#highlightHint(null);
  }

  // Lights up the hint on the side where the player sees their hand (the preview is mirrored).
  #highlightHint(hand) {
    this.#root?.querySelectorAll('.gesture-hint').forEach((hint, index) => {
      hint.classList.toggle('is-active', Boolean(hand) && index === (hand[9].x > 0.5 ? 0 : 1));
    });
  }

  #cancelCaptureCountdown() {
    if (this.#captureCountdownTimer) {
      clearTimeout(this.#captureCountdownTimer);
      this.dispatchEvent(new CustomEvent('countdown', { detail: { remaining: 0 } }));
    }
    this.#captureCountdownTimer = null;
    const countdown = this.#root?.querySelector('.gesture-countdown');
    if (countdown) countdown.hidden = true;
  }

  // On phones the button starts the countdown too: the player needs a moment to look up and pull a face.
  #captureFromButton() {
    if (this.#captureCountdownTimer) return;
    if (this.#video?.videoWidth && window.matchMedia(PORTRAIT).matches) this.#startCaptureCountdown();
    else void this.#capture();
  }

  #startCaptureCountdown() {
    this.#stopGestureLoop();
    let remaining = 3;
    const countdown = this.#root?.querySelector('.gesture-countdown');
    const status = this.#root?.querySelector('.camera-status');
    const tick = () => {
      if (!this.#root) {
        this.#cancelCaptureCountdown();
        return;
      }
      if (remaining === 0) {
        this.#cancelCaptureCountdown();
        this.#gestureEnabled = false;
        void this.#capture();
        return;
      }
      if (countdown) {
        countdown.querySelector('strong').textContent = String(remaining);
        countdown.querySelector('small').textContent = remaining === 1 ? 'Acum!' : 'Pregătește-ți grimasa!';
        countdown.hidden = false;
      }
      if (status) status.textContent = `Fotografie în ${remaining}…`;
      this.dispatchEvent(new CustomEvent('countdown', { detail: { remaining } }));
      remaining -= 1;
      this.#captureCountdownTimer = setTimeout(tick, 1000);
    };
    tick();
  }

  #isRaised(hand) {
    const palmCenterY = (hand[0].y + hand[5].y + hand[9].y + hand[13].y + hand[17].y) / 5;
    return palmCenterY < 0.5;
  }

  // Measured from the wrist, so a palm tilted to either side still counts as open.
  #isOpenPalm(hand) {
    const aspect = this.#video.videoWidth / this.#video.videoHeight;
    const fromWrist = point => Math.hypot((hand[point].x - hand[0].x) * aspect, hand[point].y - hand[0].y);
    const extendedFingers = [[8, 6], [12, 10], [16, 14], [20, 18]]
      .filter(([tip, joint]) => fromWrist(tip) > fromWrist(joint) * 1.1).length;
    return hand[0].y > hand[9].y && extendedFingers >= 3;
  }

  #checkRaisedHand(time) {
    if (!this.#gestureEnabled || !this.#video || !this.#handLandmarker) return;
    if (!this.#paused && this.#video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && time - this.#lastGestureCheck >= 180) {
      this.#lastGestureCheck = time;
      try {
        const result = this.#handLandmarker.detectForVideo(this.#video, time);
        const hands = result.landmarks || [];
        const raisedHand = hands.find(hand => this.#isRaised(hand) && this.#isOpenPalm(hand));
        const status = this.#root?.querySelector('.camera-status');
        if (raisedHand) {
          this.#lastRaisedAt = time;
          this.#gestureHoldStarted ??= time;
          this.#highlightHint(raisedHand);
          if (time - this.#gestureHoldStarted >= HOLD_MS) {
            this.#startCaptureCountdown();
            return;
          }
          if (status) status.textContent = 'Te-am văzut! Ține palma ridicată…';
        } else if (this.#gestureHoldStarted === null || time - this.#lastRaisedAt > HOLD_GRACE_MS) {
          this.#gestureHoldStarted = null;
          this.#highlightHint(null);
          if (status) status.textContent = !hands.length ? GESTURE_PROMPT : hands.some(hand => this.#isRaised(hand)) ? 'Deschide palma!' : 'Ridică palma mai sus!';
        }
      } catch {
        this.#gestureEnabled = false;
        this.#stopGestureLoop();
        const toggle = this.#root?.querySelector('.gesture-toggle');
        if (toggle) toggle.checked = false;
        const status = this.#root?.querySelector('.camera-status');
        if (status) status.textContent = 'Detecția s-a oprit. Poți fotografia cu butonul.';
        return;
      }
    }
    this.#gestureFrame = requestAnimationFrame(nextTime => this.#checkRaisedHand(nextTime));
  }

  async #capture() {
    const video = this.#video;
    const status = this.#root?.querySelector('.camera-status');
    if (!video?.videoWidth || !video?.videoHeight || !status) {
      if (status) status.textContent = 'Așteaptă să apară imaginea camerei și încearcă din nou.';
      return;
    }
    this.#gestureEnabled = false;
    this.#stopGestureLoop();
    this.#cancelCaptureCountdown();
    const gestureToggle = this.#root?.querySelector('.gesture-toggle');
    if (gestureToggle) gestureToggle.checked = false;
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) {
      status.textContent = 'Captura nu a reușit. Încearcă din nou.';
      return;
    }
    this.reset();
    this.#file = new File([blob], `expression-${Date.now()}.jpg`, { type: 'image/jpeg' });
    this.#previewUrl = URL.createObjectURL(this.#file);
    this.#stopStream();
    this.dispatchEvent(new CustomEvent('ready', { detail: { file: this.#file, previewUrl: this.#previewUrl } }));
  }

  #stopStream() {
    this.#stream?.getTracks().forEach(track => track.stop());
    this.#stream = null;
  }

  reset() {
    if (this.#previewUrl) URL.revokeObjectURL(this.#previewUrl);
    this.#previewUrl = null;
    this.#file = null;
  }

  destroy() {
    this.#gestureEnabled = false;
    this.#stopGestureLoop();
    this.#cancelCaptureCountdown();
    this.reset();
    this.#stopStream();
    this.#handLandmarker?.close();
    this.#handLandmarker = null;
    this.#video = null;
    this.#root?.replaceChildren();
    this.#root = null;
  }
}
