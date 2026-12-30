// A photo from the gallery on the whole screen, exactly as it will be saved, with Save and Share.
import { isPhoneApp } from './phone.js';
import { makePolaroid } from './polaroid.js';

const icon = path => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const SAVE = icon('<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>');
const SHARE = icon('<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.7 7.2-4.3m-7.2 6.9 7.2 4.3"/>');
const CLOSE = icon('<path d="M5 5l14 14M19 5 5 19"/>');

const toBase64 = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.addEventListener('load', () => resolve(reader.result.slice(reader.result.indexOf(',') + 1)));
  reader.addEventListener('error', () => reject(reader.error));
  reader.readAsDataURL(blob);
});

function fileName(player, score) {
  const name = player.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const time = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  return `${['grimasa', name, score, time].filter(Boolean).join('-')}.jpg`;
}

// The app saves through its own Android code (PhotoKeeper.java): downloads don't work inside it.
const keeper = () => isPhoneApp() ? globalThis.Capacitor.Plugins.PhotoKeeper : null;

async function save(file) {
  if (isPhoneApp()) {
    await keeper().save({ name: file.name, data: await toBase64(file) });
    return 'Poza e în galeria telefonului!';
  }
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'Poza a fost descărcată!';
}

const canShare = file => isPhoneApp() || Boolean(navigator.canShare?.({ files: [file] }));

async function share(file) {
  if (isPhoneApp()) await keeper().share({ name: file.name, data: await toBase64(file) });
  else await navigator.share({ files: [file] });
}

/** @param {{ photo: Blob, story: string, player: string, score: number }} memory */
export function openPhoto(memory) {
  document.querySelector('.photo-viewer')?.close();
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-viewer';
  dialog.setAttribute('aria-label', 'Poza mărită');
  dialog.autofocus = true;
  dialog.innerHTML = `
    <button class="viewer-close" type="button" aria-label="Închide">${CLOSE}</button>
    <div class="viewer-photo"><img alt=""></div>
    <p class="viewer-status" role="status"></p>
    <div class="viewer-actions">
      <button class="button primary" type="button" data-do="save" disabled>${SAVE} Salvează</button>
      <button class="button secondary" type="button" data-do="share" hidden>${SHARE} Trimite</button>
    </div>`;
  const image = dialog.querySelector('img');
  const status = dialog.querySelector('.viewer-status');
  const saveButton = dialog.querySelector('[data-do=save]');
  const shareButton = dialog.querySelector('[data-do=share]');
  let url = '';

  dialog.addEventListener('close', () => { dialog.remove(); URL.revokeObjectURL(url); });
  dialog.querySelector('.viewer-close').addEventListener('click', () => dialog.close());
  dialog.querySelector('.viewer-photo').addEventListener('click', event => { if (event.target !== image) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();

  makePolaroid(memory).then(blob => {
    if (!dialog.isConnected) return;
    const file = new File([blob], fileName(memory.player, memory.score), { type: 'image/jpeg' });
    url = URL.createObjectURL(file);
    image.src = url;
    image.alt = `${memory.player}: ${memory.story} ${memory.score} din 100`;
    saveButton.disabled = false;
    shareButton.hidden = !canShare(file);
    saveButton.addEventListener('click', async () => {
      // Stays off after a success, so a double tap does not save the photo twice.
      saveButton.disabled = true;
      try { status.textContent = await save(file); }
      catch (error) {
        saveButton.disabled = false;
        status.textContent = error?.code === 'OLD_ANDROID' ? 'Pe acest telefon folosește „Trimite”.' : 'Poza nu a putut fi salvată. Încearcă din nou.';
      }
    });
    shareButton.addEventListener('click', async () => {
      shareButton.disabled = true;
      try { await share(file); }
      catch (error) { if (error?.name !== 'AbortError') status.textContent = 'Poza nu a putut fi trimisă. Încearcă din nou.'; }
      finally { shareButton.disabled = false; }
    });
  }).catch(() => { status.textContent = 'Poza nu a putut fi pregătită.'; });
}
