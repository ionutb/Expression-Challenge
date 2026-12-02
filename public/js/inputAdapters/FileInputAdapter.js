import { BaseInputAdapter } from './BaseInputAdapter.js';
import { ACCEPTED_TYPES, MAX_FILE_BYTES } from '../config.js';

export class FileInputAdapter extends BaseInputAdapter {
  #root; #input; #file = null; #url = null; #onChange;
  get mode() { return 'file'; }
  mount(container) {
    this.#root = container;
    container.innerHTML = `<input class="file-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Alege o fotografie"><div class="drop-zone" tabindex="0" role="button" aria-label="Încarcă o fotografie"><span class="upload-icon" aria-hidden="true">↑</span><strong>Trage fotografia aici</strong><span>sau apasă pentru a selecta un fișier</span><small>JPG, PNG sau WebP · maximum 5 MB</small></div><div class="preview hidden"><img alt="Previzualizarea fotografiei"><button type="button" class="remove-image">Schimbă fotografia</button></div><p class="input-error" role="alert"></p>`;
    this.#input = container.querySelector('input');
    const zone = container.querySelector('.drop-zone');
    this.#onChange = event => this.#accept(event.target.files?.[0]);
    this.#input.addEventListener('change', this.#onChange);
    zone.addEventListener('click', () => this.#input.click());
    zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.#input.click(); } });
    for (const type of ['dragenter', 'dragover']) zone.addEventListener(type, e => { e.preventDefault(); zone.classList.add('dragging'); });
    for (const type of ['dragleave', 'drop']) zone.addEventListener(type, e => { e.preventDefault(); zone.classList.remove('dragging'); });
    zone.addEventListener('drop', e => this.#accept(e.dataTransfer.files?.[0]));
    container.querySelector('.remove-image').addEventListener('click', () => { this.reset(); this.#input.click(); });
    if (this.#file && this.#url) {
      container.querySelector('.preview img').src = this.#url;
      container.querySelector('.preview').classList.remove('hidden');
      container.querySelector('.drop-zone').classList.add('hidden');
    }
  }
  #accept(file) {
    const error = this.#root.querySelector('.input-error');
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) { error.textContent = 'Format neacceptat. Alege JPG, PNG sau WebP.'; return; }
    if (file.size > MAX_FILE_BYTES) { error.textContent = 'Fișierul depășește limita de 5 MB.'; return; }
    this.reset(); this.#file = file; this.#url = URL.createObjectURL(file);
    const preview = this.#root.querySelector('.preview');
    preview.querySelector('img').src = this.#url;
    preview.classList.remove('hidden'); this.#root.querySelector('.drop-zone').classList.add('hidden'); error.textContent = '';
    this.dispatchEvent(new CustomEvent('ready', { detail: { file, previewUrl: this.#url } }));
  }
  get image() { return this.#file; }
  get previewUrl() { return this.#url; }
  reset() {
    if (this.#url) URL.revokeObjectURL(this.#url);
    this.#url = null; this.#file = null;
    if (!this.#root) return;
    this.#input.value = ''; this.#root.querySelector('.preview').classList.add('hidden'); this.#root.querySelector('.drop-zone').classList.remove('hidden'); this.#root.querySelector('.input-error').textContent = '';
  }
  destroy() { this.reset(); this.#input?.removeEventListener('change', this.#onChange); this.#root?.replaceChildren(); }
}
