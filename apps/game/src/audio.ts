import score from "../../../assets/audio.json";
export class HearthAudio {
  private context: AudioContext | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private note = 0;
  enabled = false;
  async toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.context ??= new AudioContext();
      await this.context.resume();
      this.timer = setInterval(() => {
        this.play([score.music[this.note++ % score.music.length]!], 0.6, 0.018);
      }, 900);
    } else if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      await this.context?.suspend();
    }
    return this.enabled;
  }
  play(notes: number[], duration = 0.08, volume = 0.035) {
    if (!this.enabled || !this.context) return;
    notes.forEach((frequency, i) => {
      const osc = this.context!.createOscillator(),
        gain = this.context!.createGain(),
        at = this.context!.currentTime + i * duration;
      osc.type = "triangle";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
      osc.connect(gain);
      gain.connect(this.context!.destination);
      osc.start(at);
      osc.stop(at + duration);
    });
  }
  cue(name: "gather" | "craft" | "hurt") {
    this.play(score[name]);
  }
  async dispose() {
    if (this.timer) clearInterval(this.timer);
    await this.context?.close();
  }
}
