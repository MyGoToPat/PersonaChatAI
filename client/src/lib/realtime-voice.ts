// Realtime Voice Client for OpenAI Realtime API
// Handles WebSocket connection, audio capture, and playback

export type TranscriptCallback = (text: string, isFinal: boolean) => void;
export type SpeakingCallback = (isSpeaking: boolean) => void;
export type ErrorCallback = (error: string) => void;
export type ReadyCallback = () => void;
export type FunctionCallCallback = (name: string) => void;

export class RealtimeVoiceClient {
  private ws: WebSocket | null = null;
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private audioWorklet: AudioWorkletNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private isListening = false;
  private isConnected = false;
  private isMuted = false; // Mute pauses mic without ending conversation
  
  // Scheduled audio playback - chunks are scheduled on a continuous timeline
  // This eliminates gaps between chunks that occur with onended callbacks
  private nextPlayTime = 0;
  private isPlaying = false;
  private activeSources: AudioBufferSourceNode[] = [];
  private hasActiveResponse = false; // Track if there's an active response for safe interrupt

  private onTranscriptCallback: TranscriptCallback | null = null;
  private onSpeakingCallback: SpeakingCallback | null = null;
  private onErrorCallback: ErrorCallback | null = null;
  private onReadyCallback: ReadyCallback | null = null;
  private onFunctionCallCallback: FunctionCallCallback | null = null;

  async connect(): Promise<void> {
    try {
      // Create AudioContext
      this.audioContext = new AudioContext({ sampleRate: 24000 });

      // Load audio worklet
      await this.audioContext.audioWorklet.addModule('/audio-processor.js');

      // Connect WebSocket
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/realtime`;
      
      console.log('[RealtimeVoice] Connecting to:', wsUrl);
      this.ws = new WebSocket(wsUrl);

      return new Promise((resolve, reject) => {
        if (!this.ws) return reject(new Error('WebSocket not created'));

        this.ws.onopen = () => {
          console.log('[RealtimeVoice] WebSocket connected');
          this.isConnected = true;
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onerror = (error) => {
          console.error('[RealtimeVoice] WebSocket error:', error);
          this.onErrorCallback?.('Connection error');
          reject(error);
        };

        this.ws.onclose = () => {
          console.log('[RealtimeVoice] WebSocket closed');
          this.isConnected = false;
          this.cleanup();
        };

        // Wait for session_ready message
        const originalOnMessage = this.ws.onmessage;
        this.ws.onmessage = (event) => {
          const data = JSON.parse(event.data);
          if (data.type === 'session_ready') {
            this.ws!.onmessage = originalOnMessage;
            this.onReadyCallback?.();
            resolve();
          } else if (data.type === 'error') {
            reject(new Error(data.message));
          } else {
            this.handleMessage(event.data);
          }
        };
      });
    } catch (error: any) {
      console.error('[RealtimeVoice] Connection failed:', error);
      throw error;
    }
  }

  private handleMessage(data: string): void {
    try {
      const message = JSON.parse(data);

      switch (message.type) {
        case 'audio_delta':
          this.hasActiveResponse = true;
          this.handleAudioDelta(message.data);
          break;

        case 'transcript_delta':
          this.hasActiveResponse = true;
          this.onTranscriptCallback?.(message.data, message.isFinal || false);
          break;

        case 'response_done':
          this.hasActiveResponse = false;
          break;

        case 'function_call':
          this.onFunctionCallCallback?.(message.name);
          break;

        case 'session_ready':
          console.log('[RealtimeVoice] Session ready');
          this.onReadyCallback?.();
          break;

        case 'error':
          console.error('[RealtimeVoice] Server error:', message.message);
          this.onErrorCallback?.(message.message);
          break;
      }
    } catch (error) {
      console.error('[RealtimeVoice] Error parsing message:', error);
    }
  }

  private handleAudioDelta(base64Audio: string): void {
    if (!this.audioContext) return;

    // Decode base64 to ArrayBuffer
    const binaryString = atob(base64Audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // Schedule this chunk for immediate playback on the audio timeline
    this.scheduleAudioChunk(bytes.buffer);
  }

  // Schedule audio chunk on a continuous timeline for gapless playback
  // Each chunk is scheduled right after the previous one ends
  private scheduleAudioChunk(chunk: ArrayBuffer): void {
    if (!this.audioContext) return;

    try {
      // Convert PCM16 to Float32
      const pcm16 = new Int16Array(chunk);
      const float32 = new Float32Array(pcm16.length);
      for (let i = 0; i < pcm16.length; i++) {
        float32[i] = pcm16[i] / 32768;
      }

      // Create audio buffer at 24kHz (matching OpenAI Realtime output)
      const audioBuffer = this.audioContext.createBuffer(1, float32.length, 24000);
      audioBuffer.copyToChannel(float32, 0);

      // Create source node
      const source = this.audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioContext.destination);

      // Get current time
      const currentTime = this.audioContext.currentTime;
      
      // If this is the first chunk or we've fallen behind, reset the timeline
      if (!this.isPlaying || this.nextPlayTime < currentTime) {
        this.nextPlayTime = currentTime;
        if (!this.isPlaying) {
          this.isPlaying = true;
          this.onSpeakingCallback?.(true);
          console.log('[RealtimeVoice] First audio chunk - starting playback');
        }
      }

      // Schedule this buffer to play right after the previous one
      source.start(this.nextPlayTime);
      
      // Update next play time for the following chunk
      this.nextPlayTime += audioBuffer.duration;

      // Track active sources so we can stop them on interrupt
      this.activeSources.push(source);
      
      // Clean up source when done
      source.onended = () => {
        const idx = this.activeSources.indexOf(source);
        if (idx > -1) this.activeSources.splice(idx, 1);
        
        // If no more scheduled audio, mark as not playing
        if (this.activeSources.length === 0 && this.audioContext) {
          // Small delay to check if more chunks are coming
          setTimeout(() => {
            if (this.activeSources.length === 0) {
              this.isPlaying = false;
              this.onSpeakingCallback?.(false);
            }
          }, 100);
        }
      };
    } catch (error) {
      console.error('[RealtimeVoice] Error scheduling audio chunk:', error);
    }
  }

  async startListening(): Promise<void> {
    if (this.isListening) return;
    if (!this.audioContext || !this.ws || !this.isConnected) {
      throw new Error('Not connected');
    }

    try {
      // Resume audio context if suspended
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      // Get microphone access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 24000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      // Create audio worklet node
      this.audioWorklet = new AudioWorkletNode(this.audioContext, 'audio-capture-processor');

      // Handle audio data from worklet
      this.audioWorklet.port.onmessage = (event) => {
        // Don't send audio when muted - this lets user silence their mic while Pat talks
        if (this.ws && this.isConnected && this.isListening && !this.isMuted) {
          // Convert to base64
          const base64 = this.arrayBufferToBase64(event.data);
          this.ws.send(JSON.stringify({
            type: 'audio_chunk',
            data: base64
          }));
        }
      };

      // Connect microphone to worklet
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.sourceNode.connect(this.audioWorklet);

      this.isListening = true;
      console.log('[RealtimeVoice] Started listening');
    } catch (error: any) {
      console.error('[RealtimeVoice] Failed to start listening:', error);
      throw error;
    }
  }

  // skipCommit: true when stopping due to interrupt/stop action (no audio to commit)
  stopListening(skipCommit: boolean = false): void {
    if (!this.isListening) return;

    // Disconnect audio nodes
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.audioWorklet) {
      this.audioWorklet.disconnect();
      this.audioWorklet = null;
    }

    // Stop media stream
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    this.isListening = false;

    // Only commit audio buffer if we're not skipping it (e.g., not during an interrupt)
    // Committing an empty buffer causes errors
    if (!skipCommit && this.ws && this.isConnected) {
      this.ws.send(JSON.stringify({ type: 'commit_audio' }));
    }

    console.log('[RealtimeVoice] Stopped listening');
  }

  interrupt(): void {
    // Stop all scheduled audio sources
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch (e) {
        // Source may have already ended
      }
    }
    this.activeSources = [];
    this.nextPlayTime = 0;
    this.isPlaying = false;
    this.onSpeakingCallback?.(false);

    // Only send interrupt to server if there's an active response
    // This prevents "no active response found" errors
    if (this.ws && this.isConnected && this.hasActiveResponse) {
      this.ws.send(JSON.stringify({ type: 'interrupt' }));
      this.hasActiveResponse = false;
    }

    console.log('[RealtimeVoice] Interrupted');
  }

  // Mute microphone without ending the conversation
  // Use this when Pat is speaking to prevent noise from triggering VAD
  mute(): void {
    this.isMuted = true;
    console.log('[RealtimeVoice] Microphone muted');
  }

  // Unmute microphone to resume sending audio
  unmute(): void {
    this.isMuted = false;
    console.log('[RealtimeVoice] Microphone unmuted');
  }

  get muted(): boolean {
    return this.isMuted;
  }

  sendTextMessage(text: string): void {
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify({
        type: 'text_message',
        text
      }));
    }
  }

  // Trigger initial greeting from Pat
  sendGreeting(): void {
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify({
        type: 'greeting'
      }));
      console.log('[RealtimeVoice] Greeting requested');
    }
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private cleanup(): void {
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.audioWorklet) {
      this.audioWorklet.disconnect();
      this.audioWorklet = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    // Stop all scheduled audio sources
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch (e) {
        // Source may have already ended
      }
    }
    this.activeSources = [];
    this.nextPlayTime = 0;
    this.isListening = false;
    this.isPlaying = false;
  }

  disconnect(): void {
    this.cleanup();

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.isConnected = false;
    console.log('[RealtimeVoice] Disconnected');
  }

  // Event handlers
  onTranscript(callback: TranscriptCallback): void {
    this.onTranscriptCallback = callback;
  }

  onSpeaking(callback: SpeakingCallback): void {
    this.onSpeakingCallback = callback;
  }

  onError(callback: ErrorCallback): void {
    this.onErrorCallback = callback;
  }

  onReady(callback: ReadyCallback): void {
    this.onReadyCallback = callback;
  }

  onFunctionCall(callback: FunctionCallCallback): void {
    this.onFunctionCallCallback = callback;
  }

  get connected(): boolean {
    return this.isConnected;
  }

  get listening(): boolean {
    return this.isListening;
  }
}
