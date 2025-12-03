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
  private audioQueue: ArrayBuffer[] = [];
  private isPlaying = false;
  private currentSource: AudioBufferSourceNode | null = null;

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
          this.handleAudioDelta(message.data);
          break;

        case 'transcript_delta':
          this.onTranscriptCallback?.(message.data, message.isFinal || false);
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

    // Queue audio for playback
    this.audioQueue.push(bytes.buffer);
    
    if (!this.isPlaying) {
      this.onSpeakingCallback?.(true);
      this.playNextChunk();
    }
  }

  private async playNextChunk(): Promise<void> {
    if (!this.audioContext || this.audioQueue.length === 0) {
      this.isPlaying = false;
      this.onSpeakingCallback?.(false);
      return;
    }

    this.isPlaying = true;

    const chunk = this.audioQueue.shift()!;

    try {
      // Convert PCM16 to Float32
      const pcm16 = new Int16Array(chunk);
      const float32 = new Float32Array(pcm16.length);
      for (let i = 0; i < pcm16.length; i++) {
        float32[i] = pcm16[i] / 32768;
      }

      // Create audio buffer
      const audioBuffer = this.audioContext.createBuffer(1, float32.length, 24000);
      audioBuffer.copyToChannel(float32, 0);

      // Play audio
      const source = this.audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioContext.destination);
      
      this.currentSource = source;

      source.onended = () => {
        this.currentSource = null;
        // Play next chunk
        this.playNextChunk();
      };

      source.start();
    } catch (error) {
      console.error('[RealtimeVoice] Error playing audio chunk:', error);
      this.playNextChunk();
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
        if (this.ws && this.isConnected && this.isListening) {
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

  stopListening(): void {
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

    // Commit audio buffer
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify({ type: 'commit_audio' }));
    }

    console.log('[RealtimeVoice] Stopped listening');
  }

  interrupt(): void {
    // Stop any playing audio
    if (this.currentSource) {
      this.currentSource.stop();
      this.currentSource = null;
    }

    // Clear audio queue
    this.audioQueue = [];
    this.isPlaying = false;
    this.onSpeakingCallback?.(false);

    // Send interrupt to server
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify({ type: 'interrupt' }));
    }

    console.log('[RealtimeVoice] Interrupted');
  }

  sendTextMessage(text: string): void {
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify({
        type: 'text_message',
        text
      }));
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

    if (this.currentSource) {
      this.currentSource.stop();
      this.currentSource = null;
    }

    this.audioQueue = [];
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
