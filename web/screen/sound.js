// Small sounds made by the browser: no file, no download.

export class Sound {
  start() {
    if (this.context) return;
    try {
      const context = new AudioContext();
      this.context = context;
      const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
      this.filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 900, Q: 1.4 });
      this.level = new GainNode(context, { gain: 0 });
      source.connect(this.filter).connect(this.level).connect(context.destination);
      source.start();
    } catch {
      this.context = null;
    }
  }

  // The pitch rises as the glass fills, like a real one.
  pour(rate, full) {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.level.gain.setTargetAtTime(rate > 0 ? Math.min(0.09, 0.02 + rate * 0.006) : 0, now, 0.04);
    this.filter.frequency.setTargetAtTime(700 + full * 1500, now, 0.05);
  }

  tone(from, to, seconds, volume) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const o = new OscillatorNode(this.context, { frequency: from });
    const g = new GainNode(this.context, { gain: volume });
    o.frequency.exponentialRampToValueAtTime(to, now + seconds);
    g.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    o.connect(g).connect(this.context.destination);
    o.start(now);
    o.stop(now + seconds);
  }

  drop() {
    this.tone(900, 1700, 0.09, 0.08);
  }

  // Three rising notes for a lab without mistake, one low note for the others.
  end(perfect) {
    if (!perfect) return this.tone(330, 262, 0.5, 0.06);
    [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.5, 0.06), i * 140));
  }

  clink() {
    this.tone(2600, 2300, 0.12, 0.035);
  }
}
