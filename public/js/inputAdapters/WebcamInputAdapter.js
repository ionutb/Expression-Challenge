import { BaseInputAdapter } from './BaseInputAdapter.js';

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
  #lastGestureCheck = 0;
  #captureCountdownTimer = null;

  get mode() { return 'webcam'; }
  get image() { return this.#file; }
  get previewUrl() { return this.#previewUrl; }

  mount(container) {
    this.#root = container;
    const captured = Boolean(this.#file && this.#previewUrl);
    container.innerHTML = `<div class="camera-adapter"><div class="camera-stage"><video class="camera-video ${captured?'hidden':''}" autoplay muted playsinline aria-label="Previzualizare cameră"></video><img class="camera-captured ${captured?'':'hidden'}" alt="Fotografia capturată"><div class="camera-placeholder ${captured?'hidden':''}"><span aria-hidden="true">📷</span><strong>Se pornește camera…</strong></div><div class="gesture-countdown" hidden aria-live="assertive" role="status"><strong>3</strong><small>Pregătește-ți grimasă!</small></div><p class="camera-status" role="status" aria-live="polite">${captured?'Fotografia este gata pentru evaluare.':''}</p></div>${captured?'':`<label class="gesture-option is-enabled"><input class="gesture-toggle" type="checkbox" checked><span class="gesture-switch" aria-hidden="true"></span><span class="gesture-option-copy"><strong>Fotografiază ridicând mâna</strong><small>Activ implicit · ridică palma, apoi ai 3 secunde</small></span><span class="gesture-badge">Activ</span></label>`}<button type="button" class="button camera-capture ${captured?'hidden':''}">Fă fotografia <span>●</span></button><p class="camera-help">Detecția gestului rulează local. După ce ridici palma, pornește numărătoarea de 3 secunde; butonul face poza imediat.</p></div>`;
    this.#video = container.querySelector('.camera-video');
    if (captured) {
      container.querySelector('.camera-captured').src = this.#previewUrl;
      return;
    }
    container.querySelector('.camera-capture').addEventListener('click', () => this.#capture());
    container.querySelector('.gesture-toggle').addEventListener('change', event => {
      event.target.closest('.gesture-option')?.classList.toggle('is-enabled', event.target.checked);
      void this.#setGestureEnabled(event.target.checked);
    });
    void this.#startCamera();
    void this.#setGestureEnabled(true);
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
      if (this.#video !== video) {
        if (stream !== this.#stream) stream.getTracks().forEach(track => track.stop());
        return;
      }
      this.#stream = stream;
      video.srcObject = stream;
      await video.play();
      this.#root?.querySelector('.camera-placeholder')?.classList.add('hidden');
      if (!this.#gestureEnabled) status.textContent = 'Ești gata? Apasă butonul sau ridică mâna pentru a fotografia.';
    } catch (error) {
      if (this.#video !== video) return;
      const message = error?.name === 'NotAllowedError'
        ? 'Permite accesul la cameră în browser pentru a continua.'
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
          numHands: 1,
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
      if (status) status.textContent = 'Ridică palma deschisă în partea de sus a imaginii pentru a porni timerul de 3 secunde.';
      this.#lastGestureCheck = 0;
      this.#gestureFrame = requestAnimationFrame(time => this.#checkRaisedHand(time));
    } catch (error) {
      if (!this.#gestureEnabled) return;
      this.#gestureEnabled = false;
      const toggle = this.#root?.querySelector('.gesture-toggle');
      if (toggle) toggle.checked = false;
      toggle?.closest('.gesture-option')?.classList.remove('is-enabled');
      if (status) status.textContent = 'Detecția gestului nu a pornit. Poți fotografia în continuare cu butonul.';
    }
  }

  #stopGestureLoop() {
    if (this.#gestureFrame) cancelAnimationFrame(this.#gestureFrame);
    this.#gestureFrame = 0;
    this.#gestureHoldStarted = null;
  }

  #cancelCaptureCountdown() {
    if (this.#captureCountdownTimer) clearTimeout(this.#captureCountdownTimer);
    this.#captureCountdownTimer = null;
    const countdown = this.#root?.querySelector('.gesture-countdown');
    if (countdown) countdown.hidden = true;
  }

  #startCaptureCountdown() {
    this.#stopGestureLoop();
    let remaining = 3;
    const countdown = this.#root?.querySelector('.gesture-countdown');
    const status = this.#root?.querySelector('.camera-status');
    const tick = () => {
      if (!this.#gestureEnabled || !this.#root) {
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
        countdown.querySelector('small').textContent = remaining === 1 ? 'Zâmbește!' : 'Pregătește-ți grimasă!';
        countdown.hidden = false;
      }
      if (status) status.textContent = `Fotografie în ${remaining}…`;
      remaining -= 1;
      this.#captureCountdownTimer = setTimeout(tick, 1000);
    };
    tick();
  }

  #isRaisedOpenPalm(landmarks) {
    if (!landmarks || landmarks.length < 21) return false;
    const palmCenterY = (landmarks[0].y + landmarks[5].y + landmarks[9].y + landmarks[13].y + landmarks[17].y) / 5;
    const wristBelowKnuckles = landmarks[0].y > landmarks[9].y;
    const extendedFingers = [[8, 6], [12, 10], [16, 14], [20, 18]]
      .filter(([tip, joint]) => landmarks[tip].y < landmarks[joint].y - 0.015).length;
    return palmCenterY < 0.4 && wristBelowKnuckles && extendedFingers >= 3;
  }

  #checkRaisedHand(time) {
    if (!this.#gestureEnabled || !this.#video || !this.#handLandmarker) return;
    if (this.#video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && time - this.#lastGestureCheck >= 180) {
      this.#lastGestureCheck = time;
      try {
        const result = this.#handLandmarker.detectForVideo(this.#video, time);
        const raised = result.landmarks?.some(hand => this.#isRaisedOpenPalm(hand)) || false;
        const status = this.#root?.querySelector('.camera-status');
        if (!raised) {
          this.#gestureHoldStarted = null;
          if (status) status.textContent = 'Ridică palma deschisă în partea de sus a imaginii pentru a porni timerul de 3 secunde.';
        } else {
          this.#gestureHoldStarted ??= time;
          const heldFor = time - this.#gestureHoldStarted;
          if (heldFor >= 450) {
            if (status) status.textContent = 'Am detectat mâna ridicată! Pornește timerul…';
            this.#startCaptureCountdown();
            return;
          }
          if (status) status.textContent = 'Te-am văzut! Ține palma ridicată…';
        }
      } catch {
        this.#gestureEnabled = false;
        this.#stopGestureLoop();
        const toggle = this.#root?.querySelector('.gesture-toggle');
        if (toggle) toggle.checked = false;
        toggle?.closest('.gesture-option')?.classList.remove('is-enabled');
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
