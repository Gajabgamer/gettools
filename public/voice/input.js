// Resample the input to mono 16 kHz in small transferable blocks.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(1600);
    this.i = 0;
    this.phase = 0;
    this.sum = 0;
    this.count = 0;
    this.port.onmessage = () => {
      this.port.postMessage(this.block.slice(0, this.i));
      this.port.postMessage(null);
      this.stopped = true;
    };
  }
  process(inputs) {
    if (this.stopped) return false;
    const src = inputs[0][0];
    if (!src) return true;
    for (const value of src) {
      this.sum += value;
      this.count++;
      this.phase += 16000;
      if (this.phase >= sampleRate) {
        this.phase -= sampleRate;
        this.block[this.i++] = this.sum / this.count;
        this.count = this.sum = 0;
        if (this.i === this.block.length) {
          this.port.postMessage(this.block);
          this.i = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('voice-input', Capture);
