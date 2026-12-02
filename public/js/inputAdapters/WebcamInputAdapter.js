import { BaseInputAdapter } from './BaseInputAdapter.js';

export class WebcamInputAdapter extends BaseInputAdapter {
  #root = null;
  #stream = null;
  #file = null;
  #previewUrl = null;
  #video = null;

  get mode() { return 'webcam'; }
  get image() { return this.#file; }
  get previewUrl() { return this.#previewUrl; }

  mount(container) {
    this.#root = container;
    const captured = Boolean(this.#file && this.#previewUrl);
    container.innerHTML = `<div class="camera-adapter"><div class="camera-stage"><video class="camera-video ${captured?'hidden':''}" autoplay muted playsinline aria-label="Previzualizare cameră"></video><img class="camera-captured ${captured?'':'hidden'}" alt="Fotografia capturată"><div class="camera-placeholder ${captured?'hidden':''}"><span aria-hidden="true">📷</span><strong>Se pornește camera…</strong></div><p class="camera-status" role="status">${captured?'Fotografia este gata pentru evaluare.':''}</p></div><button type="button" class="button camera-capture ${captured?'hidden':''}">Fă fotografia <span>●</span></button><p class="camera-help">Camera rămâne pe dispozitivul tău; fotografia se trimite doar la evaluare.</p></div>`;
    this.#video = container.querySelector('.camera-video');
    if (captured) {
      container.querySelector('.camera-captured').src = this.#previewUrl;
      return;
    }
    container.querySelector('.camera-capture').addEventListener('click', () => this.#capture());
    void this.#startCamera();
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
      status.textContent = 'Ești gata? Apasă butonul pentru a captura fotografia.';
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

  async #capture() {
    const video = this.#video;
    const status = this.#root?.querySelector('.camera-status');
    if (!video?.videoWidth || !video?.videoHeight || !status) {
      if (status) status.textContent = 'Așteaptă să apară imaginea camerei și încearcă din nou.';
      return;
    }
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
    this.reset();
    this.#stopStream();
    this.#video = null;
    this.#root?.replaceChildren();
    this.#root = null;
  }
}
