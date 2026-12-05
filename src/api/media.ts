const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_BYTES = 30 * 1024 * 1024; // 30 MB
const MAX_VIDEO_SECONDS = 120; // 2 minutes

export async function validateAndPrepareMedia(
  file: File
): Promise<{ blob: Blob; mediaType: 'image' | 'video'; mimeType: string }> {
  const isImage = file.type.startsWith('image/');
  const isVideo = file.type.startsWith('video/');

  if (!isImage && !isVideo) {
    throw new Error('Only image (PNG/JPG/WebP) or short video (MP4/WebM) files are allowed.');
  }

  if (isImage) {
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error('Image exceeds the 5 MB limit.');
    }
    const compressed = await compressImage(file);
    return { blob: compressed, mediaType: 'image', mimeType: compressed.type || 'image/webp' };
  }

  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error('Video exceeds the 30 MB limit.');
  }

  const duration = await getVideoDuration(file);
  if (duration > MAX_VIDEO_SECONDS) {
    throw new Error('Video exceeds the 2-minute (120s) limit.');
  }

  return { blob: file, mediaType: 'video', mimeType: file.type || 'video/mp4' };
}

async function compressImage(file: File): Promise<Blob> {
  if (typeof document === 'undefined') return file;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxW = 1400;
      const scale = img.width > maxW ? maxW / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          resolve(blob || file);
        },
        'image/webp',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

function getVideoDuration(file: File): Promise<number> {
  if (typeof document === 'undefined') return Promise.resolve(0);
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    const url = URL.createObjectURL(file);
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(video.duration) ? video.duration : 0);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    video.src = url;
  });
}

/**
 * Generates a realistic paper-sketch placeholder PNG Blob for the seeded sample project.
 */
export async function generateSampleScreenshotBlob(
  label: string,
  subtitle: string
): Promise<Blob> {
  if (typeof document === 'undefined') {
    return new Blob([label], { type: 'text/plain' });
  }
  const canvas = document.createElement('canvas');
  canvas.width = 840;
  canvas.height = 460;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Blob([label], { type: 'text/plain' });

  ctx.fillStyle = '#12288A';
  ctx.fillRect(0, 0, 840, 460);

  ctx.strokeStyle = '#5A7AE0';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 792, 412);

  ctx.fillStyle = '#A8432A';
  ctx.fillRect(48, 48, 220, 32);
  ctx.fillStyle = '#FAF5E9';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('BRIEFLOOP PROOF', 62, 70);

  ctx.fillStyle = '#F3EAD7';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(label, 48, 150);

  ctx.fillStyle = '#E6D8BC';
  ctx.font = '20px sans-serif';
  ctx.fillText(subtitle, 48, 200);

  // Wireframe boxes
  ctx.strokeStyle = '#1A3BB8';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 240, 230, 150);
  ctx.strokeRect(305, 240, 230, 150);
  ctx.strokeRect(562, 240, 230, 150);

  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b || new Blob([label])), 'image/png');
  });
}
