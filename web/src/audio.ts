import { breathGain } from "./music";
type Sample = {
  file: string;
  hz: number;
  start: number;
  end: number;
  gain: number;
  buffer: AudioBuffer;
};
type Voice = { node: AudioBufferSourceNode; level: GainNode; midi: number };
const path = "./audio/hulusi/";
export class Sound {
  private ctx?: AudioContext;
  private output?: GainNode;
  private ready?: Promise<void>;
  private samples: Sample[] = [];
  private voice?: Voice;
  private stream?: MediaStream;
  private ticket = 0;
  private frame = 0;
  threshold = 0.04;
  muted = false;
  resume() {
    if (this.ctx && this.ctx.state !== "running") void this.ctx.resume();
  }
  init() {
    const ctx = (this.ctx ??= new AudioContext({ latencyHint: "interactive" }));
    void ctx.resume();
    if (!this.output) {
      this.output = ctx.createGain();
      this.output.connect(ctx.destination);
    }
    return (this.ready ??= this.load(ctx).catch((err) => {
      this.ready = undefined;
      throw err;
    }));
  }
  private async load(ctx: AudioContext) {
    const files: Sample[] = await (await fetch(path + "manifest.json")).json();
    this.samples = await Promise.all(
      files.map(async (s) => {
        const audio = await fetch(path + s.file);
        s.buffer = await ctx.decodeAudioData(await audio.arrayBuffer());
        return s;
      }),
    );
  }
  play(midi: number, gain: number) {
    const c = this.ctx;
    if (!c || !this.output || !this.samples.length) return;
    const now = c.currentTime;
    this.output.gain.setTargetAtTime(this.muted ? 0 : gain, now, 0.009);
    if (!gain) midi = 0;
    if (midi === this.voice?.midi) return;
    const duration = 0.024;
    if (this.voice) {
      const { level, node } = this.voice;
      level.gain.cancelScheduledValues(now);
      level.gain.setValueAtTime(level.gain.value, now);
      level.gain.linearRampToValueAtTime(0, now + duration);
      node.stop(now + duration + 0.005);
      this.voice = undefined;
    }
    if (!midi) return;
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const diff = (s: Sample) => Math.abs(Math.log2(s.hz / hz));
    const s = this.samples.reduce((a, b) => (diff(a) < diff(b) ? a : b));
    const node = c.createBufferSource(),
      level = c.createGain();
    node.buffer = s.buffer;
    node.loop = true;
    node.loopStart = s.start;
    node.loopEnd = s.end;
    node.playbackRate.value = hz / s.hz;
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(s.gain, now + duration);
    node.connect(level).connect(this.output);
    node.start();
    this.voice = { node, level, midi };
  }
  stopMic() {
    this.ticket++;
    cancelAnimationFrame(this.frame);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
  }
  async mic(change: (gain: number) => void, fail: () => void) {
    this.stopMic();
    const ticket = this.ticket;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          autoGainControl: false,
          echoCancellation: true,
          noiseSuppression: false,
        },
      });
      if (ticket !== this.ticket) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const ctx = this.ctx!,
        meter = ctx.createAnalyser();
      meter.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(meter);
      stream.getAudioTracks()[0].onended = () => {
        if (ticket === this.ticket) fail();
      };
      const data = new Float32Array(meter.fftSize);
      let gain = 0;
      const read = () => {
        meter.getFloatTimeDomainData(data);
        const rms = Math.sqrt(
          data.reduce((v, n) => v + n * n, 0) / data.length,
        );
        gain = breathGain(rms, this.threshold, !!gain);
        change(gain);
        this.frame = requestAnimationFrame(read);
      };
      read();
    } catch {
      if (ticket === this.ticket) fail();
    }
  }
}
