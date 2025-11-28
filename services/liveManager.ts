import { GoogleGenAI, LiveServerMessage, Modality, LiveSession } from "@google/genai";
import { SYSTEM_INSTRUCTION, MODEL_NAME } from "../constants";
import { createAudioBlob, decodeAudioData, decodeBase64, blobToBase64 } from "../utils/audioUtils";

interface LiveManagerCallbacks {
  onConnect: () => void;
  onDisconnect: () => void;
  onError: (error: Error) => void;
  onAudioData: (visualData: number) => void; // For visualization
}

export class LiveManager {
  private ai: GoogleGenAI;
  private sessionPromise: Promise<LiveSession> | null = null;
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private inputScriptProcessor: ScriptProcessorNode | null = null;
  private mediaStream: MediaStream | null = null;
  private nextStartTime: number = 0;
  private sources: Set<AudioBufferSourceNode> = new Set();
  private callbacks: LiveManagerCallbacks;
  private isConnected: boolean = false;
  private frameIntervalId: number | null = null;
  private currentCanvas: HTMLCanvasElement | null = null;

  constructor(callbacks: LiveManagerCallbacks) {
    this.callbacks = callbacks;
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  public async connect() {
    if (this.isConnected) return;

    try {
      // 1. Setup Audio Contexts
      this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      // Ensure contexts are running (vital for some browsers after user interaction)
      if (this.inputAudioContext.state === 'suspended') await this.inputAudioContext.resume();
      if (this.outputAudioContext.state === 'suspended') await this.outputAudioContext.resume();

      // 2. Get Microphone Stream with Echo Cancellation and Low Latency
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          latency: 0 // Request lowest possible latency
        } as any
      });

      // 3. Connect to Gemini Live
      this.sessionPromise = this.ai.live.connect({
        model: MODEL_NAME,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }, 
          },
          systemInstruction: SYSTEM_INSTRUCTION,
        },
        callbacks: {
          onopen: this.handleOpen,
          onmessage: this.handleMessage,
          onclose: this.handleClose,
          onerror: this.handleError,
        },
      });
      
      this.isConnected = true;
      this.callbacks.onConnect();

    } catch (error) {
      console.error("Connection failed:", error);
      this.callbacks.onError(error instanceof Error ? error : new Error("Connection failed"));
      this.disconnect();
    }
  }

  private handleOpen = () => {
    console.log("Session opened");
    this.startAudioInputStreaming();
    this.startVideoStreaming();
  };

  private handleMessage = async (message: LiveServerMessage) => {
    // Handle Audio Output from Model
    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    
    if (base64Audio && this.outputAudioContext) {
      try {
        const rawBytes = decodeBase64(base64Audio);
        const audioBuffer = await decodeAudioData(rawBytes, this.outputAudioContext, 24000, 1);
        
        this.playAudioBuffer(audioBuffer);
        
        // Simple visualization value (avg volume of buffer)
        const data = audioBuffer.getChannelData(0);
        let sum = 0;
        // Sample fewer points for performance
        const step = Math.floor(data.length / 50) || 1;
        for(let i=0; i<data.length; i+=step) sum += Math.abs(data[i]);
        this.callbacks.onAudioData(sum / (data.length / step));

      } catch (e) {
        console.error("Error decoding audio", e);
      }
    }

    // Handle interruption
    if (message.serverContent?.interrupted) {
      this.stopAllAudio();
    }
  };

  private handleClose = () => {
    console.log("Session closed");
    this.disconnect();
  };

  private handleError = (e: ErrorEvent) => {
    console.error("Session error", e);
    // Silent fail/retry logic could go here
  };

  private startAudioInputStreaming() {
    if (!this.inputAudioContext || !this.mediaStream) return;

    const source = this.inputAudioContext.createMediaStreamSource(this.mediaStream);
    
    // Reduced buffer size from 4096 to 2048 to lower input latency (approx 128ms at 16kHz)
    // This makes the model hear the user faster.
    this.inputScriptProcessor = this.inputAudioContext.createScriptProcessor(2048, 1, 1);

    this.inputScriptProcessor.onaudioprocess = (e) => {
      if (!this.sessionPromise || !this.isConnected) return;
      
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createAudioBlob(inputData, 16000); 

      this.sessionPromise.then(session => {
        session.sendRealtimeInput({ media: pcmBlob });
      }).catch(e => console.error("Send input failed", e));
    };

    source.connect(this.inputScriptProcessor);
    this.inputScriptProcessor.connect(this.inputAudioContext.destination);
  }

  // Allow setting the canvas externally so we can stream it
  public setCanvas(canvas: HTMLCanvasElement) {
    this.currentCanvas = canvas;
  }

  private startVideoStreaming() {
    // Send frames at 1 FPS 
    const FPS = 1; 
    
    this.frameIntervalId = window.setInterval(async () => {
      if (!this.currentCanvas || !this.sessionPromise || !this.isConnected) return;

      try {
        // Create a temporary low-res canvas for streaming to save bandwidth
        const offscreen = document.createElement('canvas');
        offscreen.width = 640;
        offscreen.height = 360; 
        const ctx = offscreen.getContext('2d');
        if(ctx) {
           ctx.drawImage(this.currentCanvas, 0, 0, offscreen.width, offscreen.height);
           
           offscreen.toBlob(async (blob) => {
             if (blob && this.sessionPromise && this.isConnected) {
               const base64Data = await blobToBase64(blob);
               this.sessionPromise.then(session => {
                 session.sendRealtimeInput({
                   media: {
                     mimeType: 'image/jpeg',
                     data: base64Data
                   }
                 });
               }).catch(e => console.error("Send video failed", e));
             }
           }, 'image/jpeg', 0.5);
        }
      } catch (e) {
        console.error("Frame capture error", e);
      }
    }, 1000 / FPS);
  }

  private playAudioBuffer(buffer: AudioBuffer) {
    if (!this.outputAudioContext) return;

    // Fix: Prevent playback drift and reduce startup latency.
    const now = this.outputAudioContext.currentTime;
    
    // If the next scheduled start time is in the past, reset it to now.
    // Adding a tiny 5ms buffer ensures the browser's audio mixer doesn't drop the packet 
    // due to "scheduling in the past".
    if (this.nextStartTime < now) {
      this.nextStartTime = now + 0.005;
    }

    const source = this.outputAudioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(this.outputAudioContext.destination); 
    
    source.onended = () => {
      this.sources.delete(source);
    };
    
    source.start(this.nextStartTime);
    this.nextStartTime += buffer.duration;
    this.sources.add(source);
  }

  private stopAllAudio() {
    this.sources.forEach(source => {
      try { source.stop(); } catch(e) {}
    });
    this.sources.clear();
    
    if(this.outputAudioContext) {
        this.nextStartTime = this.outputAudioContext.currentTime;
    }
  }

  public disconnect() {
    this.isConnected = false;
    this.stopAllAudio();
    
    if (this.frameIntervalId) clearInterval(this.frameIntervalId);
    
    if (this.inputScriptProcessor) {
      this.inputScriptProcessor.disconnect();
      this.inputScriptProcessor = null;
    }
    
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    if (this.inputAudioContext) {
      this.inputAudioContext.close();
      this.inputAudioContext = null;
    }
    
    if (this.outputAudioContext) {
      this.outputAudioContext.close();
      this.outputAudioContext = null;
    }
    
    this.sessionPromise = null;
    this.callbacks.onDisconnect();
  }
}