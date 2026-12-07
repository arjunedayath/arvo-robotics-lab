/**
 * ARVO Web Audio Sound Engine
 * Synthesizes realistic piezo buzzer tones and relay mechanical clicks
 * using the browser Web Audio API (no external audio assets required).
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.buzzerOscs = new Map(); // compId -> { osc, gain }
    this.prevRelays = new Map(); // compId -> boolean
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.16;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.16, this.ctx.currentTime, 0.015);
    }
    if (this.muted) {
      this.stopAllBuzzers();
    }
  }

  stopAllBuzzers() {
    for (const [id, node] of this.buzzerOscs.entries()) {
      try {
        if (this.ctx) {
          node.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.01);
          node.osc.stop(this.ctx.currentTime + 0.04);
        } else {
          node.osc.stop();
        }
      } catch {
        // Ignore already-stopped oscillator
      }
      this.buzzerOscs.delete(id);
    }
  }

  reset() {
    this.stopAllBuzzers();
    this.prevRelays.clear();
  }

  playRelayClick(energized) {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(energized ? 190 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.022);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.026);
  }

  sync(sim) {
    if (!sim.running || this.muted) {
      this.stopAllBuzzers();
      if (!sim.running) this.prevRelays.clear();
      return;
    }
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const activeBuzzers = new Set();

    for (const comp of sim.components) {
      const vis = sim.actuatorVisuals[comp.id];
      if (!vis) continue;

      if (comp.type === 'buzzer') {
        if (vis.active && vis.freq > 0) {
          activeBuzzers.add(comp.id);
          const freq = Math.max(80, Math.min(8000, Number(vis.freq) || 1200));
          let entry = this.buzzerOscs.get(comp.id);
          if (!entry) {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.28, now + 0.012);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now);
            entry = { osc, gain };
            this.buzzerOscs.set(comp.id, entry);
          } else {
            entry.osc.frequency.setTargetAtTime(freq, now, 0.008);
          }
        }
      } else if (comp.type === 'relay_module') {
        const prev = this.prevRelays.get(comp.id);
        const cur = Boolean(vis.active);
        if (prev !== undefined && prev !== cur) {
          this.playRelayClick(cur);
        }
        this.prevRelays.set(comp.id, cur);
      }
    }

    // Stop buzzers that turned off
    for (const [id, entry] of this.buzzerOscs.entries()) {
      if (!activeBuzzers.has(id)) {
        try {
          entry.gain.gain.setTargetAtTime(0, now, 0.01);
          entry.osc.stop(now + 0.04);
        } catch {
          // Ignore
        }
        this.buzzerOscs.delete(id);
      }
    }
  }
}
