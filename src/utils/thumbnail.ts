/**
 * Captures a small JPEG thumbnail frame from an imported video element for the timeline filmstrip.
 */
export async function captureVideoThumbnail(video: HTMLVideoElement): Promise<string> {
  return new Promise((resolve) => {
    const fallback = '';
    try {
      const prevTime = video.currentTime;
      const targetTime = Math.min(0.4, Math.max(0, (video.duration || 0) * 0.1));

      const draw = () => {
        try {
          const canvas = document.createElement('canvas');
          const vw = video.videoWidth || 160;
          const vh = video.videoHeight || 90;
          const h = 84;
          const w = Math.max(48, Math.round((vw / vh) * h));
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(fallback);
            return;
          }
          ctx.drawImage(video, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
          video.currentTime = prevTime;
          resolve(dataUrl);
        } catch {
          resolve(fallback);
        }
      };

      if (Math.abs(video.currentTime - targetTime) < 0.05 && video.readyState >= 2) {
        draw();
        return;
      }

      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        draw();
      };
      video.addEventListener('seeked', onSeeked);
      video.currentTime = targetTime;

      window.setTimeout(() => {
        video.removeEventListener('seeked', onSeeked);
        resolve(fallback);
      }, 1500);
    } catch {
      resolve(fallback);
    }
  });
}
