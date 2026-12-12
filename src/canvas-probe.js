// A GPU read of even a 32 px thumbnail can wait for the whole frame on
// Android. Transfer the completed composite, including the top layer of
// marks. Only the worker waits for the GPU to return the pixels.
const SOURCE = `
  const ctx = new OffscreenCanvas(32, 32).getContext('2d', { willReadFrequently: true });
  ctx.globalCompositeOperation = 'copy';
  onmessage = ({ data: image }) => {
    try { ctx.drawImage(image, 0, 0); } finally { image.close(); }
    const pixels = ctx.getImageData(0, 0, 32, 32).data;
    postMessage(pixels, [pixels.buffer]);
  };
`;

export function createProbeReader(onFailure) {
  if (typeof OffscreenCanvas !== 'function' || typeof Worker !== 'function') return null;
  try {
    const canvas = new OffscreenCanvas(32, 32);
    if (typeof canvas.transferToImageBitmap !== 'function') return null;
    const ctx = canvas.getContext('2d', { willReadFrequently: false });
    if (!ctx) return null;
    ctx.imageSmoothingQuality = 'high';
    const url = URL.createObjectURL(new Blob([SOURCE], { type: 'text/javascript' }));
    let worker;
    try { worker = new Worker(url); } finally { URL.revokeObjectURL(url); }

    // One ordered channel. Keep the frame's metadata on this side. Fall
    // back to local reads if a worker dies or cannot keep up.
    const pending = [];
    const stop = () => {
      if (!worker) return;
      worker.terminate();
      worker = null;
      pending.length = 0;
    };
    worker.onmessage = ({ data }) => pending.shift()?.(data);
    worker.onerror = worker.onmessageerror = () => { stop(); onFailure(); };
    function read(done) {
      if (!worker) return false;
      if (pending.length >= 4) { stop(); return false; }
      let image;
      try {
        image = canvas.transferToImageBitmap();
        worker.postMessage(image, [image]);
        pending.push(done);
        return true;
      } catch {
        stop();
        // transferToImageBitmap clears the source. Restore it if posting
        // failed so the synchronous fallback reads this very frame.
        if (image) { ctx.drawImage(image, 0, 0); image.close(); }
        return false;
      }
    }
    return { canvas, ctx, read };
  } catch { return null; } // e.g. a frame with workers disabled
}
