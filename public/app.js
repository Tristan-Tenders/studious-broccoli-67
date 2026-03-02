/* ── State ─────────────────────────────────────────────── */
let photos = [];          // [{filename, url, uploadedAt}]
let lightboxIndex = 0;
let selectedFiles = [];   // File objects queued for upload

/* ── DOM refs ──────────────────────────────────────────── */
const gallery        = document.getElementById('gallery');
const emptyState     = document.getElementById('empty-state');
const photoCount     = document.getElementById('photo-count');

const openUploadBtn  = document.getElementById('open-upload');
const modalOverlay   = document.getElementById('modal-overlay');
const modalClose     = document.getElementById('modal-close');
const cancelBtn      = document.getElementById('cancel-btn');
const dropZone       = document.getElementById('drop-zone');
const browseBtn      = document.getElementById('browse-btn');
const fileInput      = document.getElementById('file-input');
const previewGrid    = document.getElementById('preview-grid');
const selectedCount  = document.getElementById('selected-count');
const uploadBtn      = document.getElementById('upload-btn');
const uploadProgress = document.getElementById('upload-progress');
const progressFill   = document.getElementById('progress-fill');
const progressLabel  = document.getElementById('progress-label');

const lightbox       = document.getElementById('lightbox');
const lightboxImg    = document.getElementById('lightbox-img');
const lightboxClose  = document.getElementById('lightbox-close');
const lightboxPrev   = document.getElementById('lightbox-prev');
const lightboxNext   = document.getElementById('lightbox-next');
const lightboxCounter= document.getElementById('lightbox-counter');
const lightboxDelete = document.getElementById('lightbox-delete');

/* ── Gallery rendering ─────────────────────────────────── */
function renderGallery() {
  gallery.innerHTML = '';

  if (photos.length === 0) {
    emptyState.classList.remove('hidden');
    photoCount.textContent = '0 photos';
    return;
  }

  emptyState.classList.add('hidden');
  photoCount.textContent = `${photos.length} photo${photos.length === 1 ? '' : 's'}`;

  photos.forEach((photo, i) => {
    const item = document.createElement('div');
    item.className = 'gallery-item';
    item.dataset.index = i;

    const img = document.createElement('img');
    img.src = photo.url;
    img.alt = photo.filename;
    img.loading = 'lazy';
    img.decoding = 'async';

    const overlay = document.createElement('div');
    overlay.className = 'gallery-item-overlay';

    const date = document.createElement('span');
    date.className = 'gallery-item-date';
    date.textContent = formatDate(photo.uploadedAt);
    overlay.appendChild(date);

    item.appendChild(img);
    item.appendChild(overlay);
    item.addEventListener('click', () => openLightbox(i));
    gallery.appendChild(item);
  });
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

/* ── API calls ─────────────────────────────────────────── */
async function fetchPhotos() {
  try {
    const res = await fetch('/api/photos');
    photos = await res.json();
    renderGallery();
  } catch (e) {
    console.error('Failed to load photos', e);
  }
}

async function uploadFiles(files) {
  const form = new FormData();
  files.forEach(f => form.append('photos', f));

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener('progress', e => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 100);
        progressFill.style.width = pct + '%';
        progressLabel.textContent = `Uploading… ${pct}%`;
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(JSON.parse(xhr.responseText));
      } else {
        reject(new Error(xhr.responseText));
      }
    });

    xhr.addEventListener('error', () => reject(new Error('Network error')));
    xhr.open('POST', '/api/photos');
    xhr.send(form);
  });
}

async function deletePhoto(filename) {
  const res = await fetch(`/api/photos/${encodeURIComponent(filename)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Delete failed');
}

/* ── Upload modal ──────────────────────────────────────── */
function openModal() {
  selectedFiles = [];
  previewGrid.innerHTML = '';
  uploadBtn.disabled = true;
  selectedCount.textContent = '';
  uploadProgress.classList.add('hidden');
  progressFill.style.width = '0%';
  progressLabel.textContent = 'Uploading…';
  modalOverlay.classList.add('open');
}

function closeModal() {
  modalOverlay.classList.remove('open');
}

function addFiles(newFiles) {
  const images = [...newFiles].filter(f => f.type.startsWith('image/'));
  selectedFiles = [...selectedFiles, ...images];
  updatePreview();
}

function updatePreview() {
  previewGrid.innerHTML = '';
  selectedFiles.forEach(file => {
    const thumb = document.createElement('div');
    thumb.className = 'preview-thumb';
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    img.alt = file.name;
    thumb.appendChild(img);
    previewGrid.appendChild(thumb);
  });

  const n = selectedFiles.length;
  uploadBtn.disabled = n === 0;
  selectedCount.textContent = n > 0 ? `${n} file${n === 1 ? '' : 's'} selected` : '';
}

openUploadBtn.addEventListener('click', openModal);
modalClose.addEventListener('click', closeModal);
cancelBtn.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });

browseBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });

dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  addFiles(e.dataTransfer.files);
});

uploadBtn.addEventListener('click', async () => {
  if (selectedFiles.length === 0) return;

  uploadBtn.disabled = true;
  cancelBtn.disabled = true;
  uploadProgress.classList.remove('hidden');

  try {
    await uploadFiles(selectedFiles);
    progressFill.style.width = '100%';
    progressLabel.textContent = 'Done!';
    await fetchPhotos();
    setTimeout(closeModal, 500);
  } catch (err) {
    progressLabel.textContent = 'Upload failed: ' + err.message;
    uploadBtn.disabled = false;
  } finally {
    cancelBtn.disabled = false;
  }
});

/* ── Lightbox ──────────────────────────────────────────── */
function openLightbox(index) {
  lightboxIndex = index;
  showLightboxPhoto();
  lightbox.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  lightbox.classList.remove('open');
  document.body.style.overflow = '';
}

function showLightboxPhoto() {
  const photo = photos[lightboxIndex];
  lightboxImg.style.opacity = '0';
  lightboxImg.onload = () => { lightboxImg.style.opacity = '1'; };
  lightboxImg.src = photo.url;
  lightboxImg.alt = photo.filename;
  lightboxCounter.textContent = `${lightboxIndex + 1} / ${photos.length}`;
  lightboxPrev.style.display = lightboxIndex === 0 ? 'none' : '';
  lightboxNext.style.display = lightboxIndex === photos.length - 1 ? 'none' : '';
}

lightboxClose.addEventListener('click', closeLightbox);
lightbox.addEventListener('click', e => { if (e.target === lightbox) closeLightbox(); });

lightboxPrev.addEventListener('click', () => {
  if (lightboxIndex > 0) { lightboxIndex--; showLightboxPhoto(); }
});
lightboxNext.addEventListener('click', () => {
  if (lightboxIndex < photos.length - 1) { lightboxIndex++; showLightboxPhoto(); }
});

lightboxDelete.addEventListener('click', async () => {
  const photo = photos[lightboxIndex];
  if (!confirm(`Delete "${photo.filename}"?`)) return;
  try {
    await deletePhoto(photo.filename);
    await fetchPhotos();
    if (photos.length === 0) { closeLightbox(); return; }
    lightboxIndex = Math.min(lightboxIndex, photos.length - 1);
    showLightboxPhoto();
  } catch (e) {
    alert('Could not delete photo.');
  }
});

/* ── Keyboard navigation ───────────────────────────────── */
document.addEventListener('keydown', e => {
  if (!lightbox.classList.contains('open')) return;
  if (e.key === 'ArrowLeft')  { if (lightboxIndex > 0) { lightboxIndex--; showLightboxPhoto(); } }
  if (e.key === 'ArrowRight') { if (lightboxIndex < photos.length - 1) { lightboxIndex++; showLightboxPhoto(); } }
  if (e.key === 'Escape')     closeLightbox();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalOverlay.classList.contains('open')) closeModal();
});

/* ── Init ──────────────────────────────────────────────── */
fetchPhotos();
