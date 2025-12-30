import { Component, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GeminiService } from './services/gemini.service';
import { LoadingSpinnerComponent } from './components/loading-spinner/loading-spinner.component';

type AppState = 'config_error' | 'description' | 'logo_generated' | 'animating' | 'video_generated';
type Logo = { base64: string; mimeType: string; dataUrl: string; };

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, LoadingSpinnerComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private geminiService = inject(GeminiService);

  appState = signal<AppState>('description');
  logoDescription = signal('');
  animationPrompt = signal('Cinematic reveal of this logo with epic lighting and a subtle zoom effect.');
  aspectRatio = signal<'1:1' | '16:9' | '9:16'>('1:1');
  
  generatedLogo = signal<Logo | null>(null);
  uploadedImage = signal<Logo | null>(null);
  
  generatedVideoUrl = signal<string | null>(null);

  isLoadingLogo = signal(false);
  isLoadingVideo = signal(false);
  loadingVideoMessage = signal('');
  error = signal<string | null>(null);

  constructor() {
    if (!this.geminiService.isConfigured()) {
      this.appState.set('config_error');
      this.error.set('API key is not configured. Please set the API_KEY environment variable.');
    }
  }

  get imageToAnimate(): Logo | null {
    return this.uploadedImage() || this.generatedLogo();
  }

  async onGenerateLogo() {
    if (!this.logoDescription().trim()) {
      this.error.set('Please enter a description for your logo.');
      return;
    }
    this.error.set(null);
    this.isLoadingLogo.set(true);
    this.uploadedImage.set(null); // Clear any uploaded image

    try {
      const { base64, mimeType } = await this.geminiService.generateLogo(this.logoDescription(), this.aspectRatio());
      const dataUrl = `data:${mimeType};base64,${base64}`;
      this.generatedLogo.set({ base64, mimeType, dataUrl });
      this.appState.set('logo_generated');
    } catch (e: any) {
      console.error(e);
      this.error.set(e.message || 'An unknown error occurred while generating the logo.');
    } finally {
      this.isLoadingLogo.set(false);
    }
  }

  handleFileUpload(event: Event) {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        this.error.set('Please upload a valid image file.');
        return;
      }
      this.error.set(null);
      this.generatedLogo.set(null); // Clear generated logo
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        this.uploadedImage.set({
          base64: result.split(',')[1],
          mimeType: file.type,
          dataUrl: result
        });
        this.appState.set('logo_generated');
      };
      reader.readAsDataURL(file);
    }
  }

  async onAnimate() {
    if (!this.animationPrompt().trim()) {
      this.error.set('Please enter a prompt for the animation.');
      return;
    }
    const image = this.imageToAnimate;
    if (!image) {
      this.error.set('No image is available to animate.');
      return;
    }

    this.error.set(null);
    this.isLoadingVideo.set(true);
    this.appState.set('animating');

    try {
      const videoUrl = await this.geminiService.animateImage(
        this.animationPrompt(),
        { base64: image.base64, mimeType: image.mimeType },
        this.loadingVideoMessage
      );
      this.generatedVideoUrl.set(videoUrl);
      this.appState.set('video_generated');
    } catch (e: any) {
      console.error(e);
      this.error.set(e.message || 'An unknown error occurred while animating the logo.');
      this.appState.set('logo_generated'); // Go back to the previous step on error
    } finally {
      this.isLoadingVideo.set(false);
    }
  }

  startOver() {
    this.appState.set('description');
    this.logoDescription.set('');
    this.animationPrompt.set('Cinematic reveal of this logo with epic lighting and a subtle zoom effect.');
    this.generatedLogo.set(null);
    this.uploadedImage.set(null);
    this.generatedVideoUrl.set(null);
    this.error.set(null);
    this.isLoadingLogo.set(false);
    this.isLoadingVideo.set(false);
  }
}
