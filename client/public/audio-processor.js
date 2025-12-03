// AudioWorklet processor for capturing microphone audio as PCM16
// This runs in a separate audio thread for low-latency processing
//
// AUDIO FORMAT NOTES:
// - Browser typically provides audio at 48kHz, but AudioContext is created at 24kHz
// - The AudioContext resamples automatically when sampleRate is set to 24000
// - We output PCM16 frames (Int16Array) which match OpenAI Realtime API's pcm16 format
// - OpenAI expects 24kHz mono PCM16 audio
// - Buffer size of 2400 samples = 100ms at 24kHz

class AudioCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    // 100ms chunks at 24kHz sample rate (matches OpenAI Realtime API expectation)
    this.bufferSize = 2400;
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    
    if (!input || !input[0]) {
      return true;
    }

    const inputChannel = input[0];

    for (let i = 0; i < inputChannel.length; i++) {
      this.buffer[this.bufferIndex++] = inputChannel[i];

      if (this.bufferIndex >= this.bufferSize) {
        // Convert Float32 to PCM16
        const pcm16 = new Int16Array(this.bufferSize);
        for (let j = 0; j < this.bufferSize; j++) {
          const sample = Math.max(-1, Math.min(1, this.buffer[j]));
          pcm16[j] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
        }

        // Send to main thread
        this.port.postMessage(pcm16.buffer, [pcm16.buffer]);

        // Reset buffer
        this.buffer = new Float32Array(this.bufferSize);
        this.bufferIndex = 0;
      }
    }

    return true;
  }
}

registerProcessor('audio-capture-processor', AudioCaptureProcessor);
