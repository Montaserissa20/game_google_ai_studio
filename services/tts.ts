import { GoogleGenAI, Modality } from "@google/genai";
import { TTS_MODEL_NAME } from "../constants";
import { decodeBase64, decodeAudioData } from "../utils/audioUtils";

export class TTSService {
  private ai: GoogleGenAI;
  private audioContext: AudioContext | null = null;
  private isPlaying: boolean = false;
  private audioCache: Map<string, AudioBuffer> = new Map();

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
    // Initialize context on first user interaction if possible, or lazy load
  }

  private getAudioContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    return this.audioContext;
  }

  public async speak(text: string) {
    if (!text) return;

    try {
      const ctx = this.getAudioContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      // Check cache first
      if (this.audioCache.has(text)) {
        this.playBuffer(this.audioCache.get(text)!);
        return;
      }

      // Generate Speech
      const response = await this.ai.models.generateContent({
        model: TTS_MODEL_NAME,
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      
      if (!base64Audio) {
        throw new Error("No audio data returned");
      }

      // Decode
      const rawBytes = decodeBase64(base64Audio);
      // TTS model returns raw PCM at 24kHz
      const audioBuffer = await decodeAudioData(rawBytes, ctx, 24000, 1);
      
      // Cache and play
      this.audioCache.set(text, audioBuffer);
      this.playBuffer(audioBuffer);

    } catch (error) {
      console.error("TTS Error:", error);
    }
  }

  private playBuffer(buffer: AudioBuffer) {
    const ctx = this.getAudioContext();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
    this.isPlaying = true;
    source.onended = () => {
      this.isPlaying = false;
    };
  }

  public stop() {
    if (this.audioContext) {
      this.audioContext.suspend();
      this.audioContext = null; 
    }
  }
}

export const ttsService = new TTSService();