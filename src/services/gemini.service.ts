import { Injectable, signal, WritableSignal } from '@angular/core';
import { GoogleGenAI } from '@google/genai';

// A helper function to create a delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

@Injectable({
  providedIn: 'root',
})
export class GeminiService {
  private ai: GoogleGenAI | null = null;
  private readonly apiKey = process.env.API_KEY;

  constructor() {
    if (this.apiKey) {
      this.ai = new GoogleGenAI({ apiKey: this.apiKey });
    } else {
      console.error('API_KEY environment variable not set.');
    }
  }

  isConfigured(): boolean {
    return !!this.ai;
  }

  async generateLogo(description: string, aspectRatio: '1:1' | '16:9' | '9:16'): Promise<{base64: string, mimeType: string}> {
    if (!this.ai) throw new Error('Gemini AI client not initialized.');

    const prompt = `A professional, modern, vector-style logo for a company. The company is described as: "${description}". The logo should be on a clean, solid, transparent background. High resolution, minimalist, iconic.`;

    const response = await this.ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt,
        config: {
          numberOfImages: 1,
          outputMimeType: 'image/png',
          aspectRatio: aspectRatio,
        },
    });

    const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
    return { base64: base64ImageBytes, mimeType: 'image/png' };
  }

  async animateImage(
    prompt: string,
    image: { base64: string, mimeType: string },
    loadingMessageSignal: WritableSignal<string>
  ): Promise<string> {
    if (!this.ai) throw new Error('Gemini AI client not initialized.');

    const loadingMessages = [
        'Warming up the animation engine...',
        'Sketching initial keyframes...',
        'Applying digital ink and paint...',
        'Rendering cinematic lighting...',
        'This can take a few minutes, adding special effects...',
        'Finalizing your masterpiece...',
        'Almost there, preparing for playback...'
    ];
    let messageIndex = 0;
    loadingMessageSignal.set(loadingMessages[messageIndex]);
    
    let operation = await this.ai.models.generateVideos({
      model: 'veo-2.0-generate-001',
      prompt: prompt,
      image: {
        imageBytes: image.base64,
        mimeType: image.mimeType,
      },
      config: {
        numberOfVideos: 1,
      }
    });

    while (!operation.done) {
      await delay(10000); // Poll every 10 seconds
      messageIndex = (messageIndex + 1) % loadingMessages.length;
      loadingMessageSignal.set(loadingMessages[messageIndex]);
      operation = await this.ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) {
        throw new Error("Video generation completed, but no download link was found.");
    }

    loadingMessageSignal.set("Downloading your video...");
    const response = await fetch(`${downloadLink}&key=${this.apiKey}`);
    if (!response.ok) {
        throw new Error(`Failed to download video: ${response.statusText}`);
    }
    const videoBlob = await response.blob();
    return URL.createObjectURL(videoBlob);
  }
}
