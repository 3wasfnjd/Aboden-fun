/** تسجيل الإعادة فيديو بالصوت وحفظه في الجوال. الصورة تُنسخ كل لقطة إلى لوحة ثنائية (كل المتصفحات تعرف تسجلها)، والصوت من محرك الصوت نفسه. */
const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export class Recorder {
  private rec: MediaRecorder | null = null; private parts: Blob[] = []; private flat: HTMLCanvasElement | null = null; private ctx: CanvasRenderingContext2D | null = null; private tap: MediaStreamAudioDestinationNode | null = null; private nodes: AudioNode[] = []; private t0 = 0; private done: ((f: File | null) => void) | null = null;
  static get works() { return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function'; }
  get on() { return !!this.rec; }
  get seconds() { return this.rec ? (performance.now() - this.t0) / 1000 : 0; }
  start(from: HTMLCanvasElement, audio: { context: AudioContext | null; nodes: AudioNode[] }): boolean {
    if (this.rec || !Recorder.works) return false; const type = TYPES.find(t => MediaRecorder.isTypeSupported(t)); if (!type) return false;
    const k = Math.min(1, 1920 / Math.max(from.width, from.height)), c = this.flat = document.createElement('canvas'); c.width = Math.round(from.width * k / 2) * 2; c.height = Math.round(from.height * k / 2) * 2; this.ctx = c.getContext('2d', { alpha: false }); if (!this.ctx) return false; this.ctx.fillRect(0, 0, 2, 2);
    const s = c.captureStream(60); if (audio.context && audio.nodes.length) { try { this.tap = audio.context.createMediaStreamDestination(); for (const n of audio.nodes) n.connect(this.tap); this.nodes = audio.nodes; for (const t of this.tap.stream.getAudioTracks()) s.addTrack(t); } catch { this.tap = null; } }
    try { this.rec = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 20e6, audioBitsPerSecond: 192e3 }); } catch { this.off(); return false; }
    this.parts = []; this.rec.ondataavailable = e => { if (e.data.size) this.parts.push(e.data); }; this.rec.onstop = () => { const t = type.split(';')[0], f = this.parts.length ? new File(this.parts, `aboden-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${t.endsWith('mp4') ? 'mp4' : 'webm'}`, { type: t }) : null; this.parts = []; this.off(); this.done?.(f); this.done = null; }; this.rec.onerror = () => this.stop(); this.rec.start(1000); this.t0 = performance.now(); return true;
  }
  /** بعد رسم كل صورة، في نفس اللحظة */
  frame(from: HTMLCanvasElement) { if (this.rec && this.ctx && this.flat) this.ctx.drawImage(from, 0, 0, this.flat.width, this.flat.height); }
  stop(): Promise<File | null> { return new Promise(r => { if (!this.rec || this.rec.state === 'inactive') { r(null); return; } this.done = r; this.rec.stop(); }); }
  private off() { for (const n of this.nodes) if (this.tap) try { n.disconnect(this.tap); } catch { /* انفصل */ } this.rec = null; this.tap = null; this.nodes = []; this.ctx = null; this.flat = null; }
}
/** ورقة المشاركة في الجوال فيها «حفظ الفيديو»؛ وإذا ما كانت متاحة ننزّل الملف. لازم تُستدعى من ضغطة. */
export async function save(f: File): Promise<boolean> {
  const n = navigator as Navigator & { canShare?: (d: ShareData) => boolean }; if (n.canShare?.({ files: [f] })) { try { await n.share({ files: [f] }); return true; } catch (e) { if ((e as Error).name === 'AbortError') return false; } }
  const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return true;
}
