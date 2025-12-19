import { GoogleGenAI, Type, Schema, Modality } from "@google/genai";
import { StoryStructure } from "../types";

// Initialize the client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Generates the story text structure, including pagination and image prompts.
 */
export const generateStoryText = async (
  topic: string,
  audience: string,
  stylePreference?: string,
  additionalWishes?: string
): Promise<StoryStructure> => {
  const modelId = "gemini-2.5-flash";

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: "The title of the story book." },
      visualStyle: {
        type: Type.STRING,
        description: "A concise description of the art style (e.g., 'watercolor', '3d render', 'pencil sketch') to keep images consistent.",
      },
      characterDescription: {
        type: Type.STRING,
        description: "A detailed physical description of the main character to ensure consistency across images.",
      },
      coverImagePrompt: {
        type: Type.STRING,
        description: "A creative, inviting description for the book cover image, featuring the main character and theme.",
      },
      pages: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            pageNumber: { type: Type.INTEGER },
            text: { type: Type.STRING, description: "The story text for this page (approx 2-4 sentences)." },
            imagePrompt: {
              type: Type.STRING,
              description: "A specific description of the scene for this page, incorporating the character and action.",
            },
          },
          required: ["pageNumber", "text", "imagePrompt"],
        },
      },
    },
    required: ["title", "visualStyle", "characterDescription", "coverImagePrompt", "pages"],
  };

  let promptText = `
    Create a children's storybook about "${topic}" for an audience of "${audience}".
    The story should have exactly 5 pages.
    Language: Please write the story in the language used in the topic "${topic}". If the topic is in German, write in German. If English, write in English.
  `;

  if (stylePreference && stylePreference !== 'Frei wählbar') {
    promptText += `\nThe user specifically requested this visual style: "${stylePreference}". Please ensure the 'visualStyle' field reflects this.`;
  }

  if (additionalWishes) {
    promptText += `\nAdditional user requirements: "${additionalWishes}". Please incorporate these into the story or character design.`;
  }

  promptText += `
    Crucial: 
    1. Define a consistent visual style.
    2. Define a main character description that we can reuse.
    3. Generate a compelling Cover Image Prompt.
    4. For each page, provide the text and a descriptive image prompt that INCLUDES the character description to ensure consistency.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature: 0.7,
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response text from Gemini.");
    return JSON.parse(text) as StoryStructure;
  } catch (error) {
    console.error("Error generating story structure:", error);
    throw error;
  }
};

// Helper to extract image from generateContent response
const extractImage = (response: any): string | null => {
  if (response.candidates?.[0]?.content?.parts) {
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData && part.inlineData.data) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
  }
  return null;
};

// Helper to create a fallback SVG placeholder
const createPlaceholderImage = () => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#f5f5f4"/>
      <rect x="20" y="20" width="472" height="472" fill="none" stroke="#e7e5e4" stroke-width="4" stroke-dasharray="10 10"/>
      <text x="50%" y="45%" font-family="sans-serif" font-size="24" fill="#a8a29e" text-anchor="middle" font-weight="bold">Bild fehlt</text>
      <text x="50%" y="55%" font-family="sans-serif" font-size="14" fill="#a8a29e" text-anchor="middle">Bitte neu generieren</text>
    </svg>
  `;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
};

/**
 * Generates an illustration for a specific page.
 * Uses multiple fallbacks and prompt simplification to ensure success.
 */
export const generateIllustration = async (
  scenePrompt: string,
  style: string,
  characterDesc: string
): Promise<string> => {
  
  // 1. Full Detailed Prompt
  const fullPrompt = `
    Create a high-quality book illustration.
    Style: ${style}.
    Character: ${characterDesc}.
    Scene: ${scenePrompt}.
    Requirements: No text in image. High resolution. 1:1 aspect ratio.
  `;

  // 2. Simplified Prompt (for fallback)
  // Removing character details often helps with "safety" blocks if the description was too specific
  const simplifiedPrompt = `
    Illustration. Style: ${style}. 
    Scene: ${scenePrompt}. 
    Atmosphere: magical, colorful.
  `;

  // Helper delay function
  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  let lastError = null;

  // --- Attempt 1: Gemini 2.5 Flash Image (Preferred) ---
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: { parts: [{ text: fullPrompt }] },
      config: {
        imageConfig: { aspectRatio: "1:1" } 
      }
    });

    const img = extractImage(response);
    if (img) return img;
    console.warn("Gemini 2.5 Flash Image (Full): No image data.");
  } catch (error) {
    console.warn("Gemini 2.5 Flash Image (Full) failed:", error);
    lastError = error;
  }

  // --- Attempt 2: Gemini 2.5 Flash Image (Simplified Prompt) ---
  await delay(1000);
  try {
    console.log("Retrying with simplified prompt...");
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: { parts: [{ text: simplifiedPrompt }] },
      config: {
        imageConfig: { aspectRatio: "1:1" } 
      }
    });

    const img = extractImage(response);
    if (img) return img;
    console.warn("Gemini 2.5 Flash Image (Simple): No image data.");
  } catch (error) {
    console.warn("Gemini 2.5 Flash Image (Simple) failed:", error);
    lastError = error;
  }

  // --- Attempt 3: Imagen 4.0 (Fallback) ---
  await delay(1000);
  try {
    console.log("Falling back to Imagen 4.0...");
    const response = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: simplifiedPrompt, // Use simple prompt for better success chance
      config: {
        numberOfImages: 1,
        outputMimeType: 'image/jpeg',
        aspectRatio: '1:1',
      },
    });
    
    if (response.generatedImages && response.generatedImages.length > 0) {
      const base64 = response.generatedImages[0].image.imageBytes;
      return `data:image/jpeg;base64,${base64}`;
    }
  } catch (error) {
    console.error("Imagen generation failed:", error);
    lastError = error;
  }

  // --- Final Fallback: Placeholder ---
  // We MUST return a string to prevent the UI from crashing with "No image data returned"
  console.error("All image generation attempts failed. Returning placeholder.");
  return createPlaceholderImage();
};

/**
 * Translates a given text to the target language using Gemini.
 */
export const translateText = async (text: string, targetLanguage: string): Promise<string> => {
  const modelId = "gemini-2.5-flash";
  
  const prompt = `
    Translate the following text into ${targetLanguage}.
    Keep the tone appropriate for a children's storybook. 
    Maintain the original meaning and simple vocabulary suitable for the context.
    
    Text to translate:
    "${text}"
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
    });

    return response.text || text;
  } catch (error) {
    console.error("Translation failed:", error);
    return text; // Return original on error
  }
};

/**
 * Generates speech audio from text using Gemini TTS.
 */
export const generateSpeech = async (text: string, voiceName: string = 'Puck'): Promise<string | undefined> => {
  if (!text) return undefined;
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName },
          },
        },
      },
    });
    
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  } catch (error) {
    console.error("Speech generation failed:", error);
    throw error;
  }
};

// Helpers for Audio Decoding
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function decodeAudioData(
  base64: string,
  ctx: AudioContext
): Promise<AudioBuffer> {
  const bytes = decode(base64);
  const dataInt16 = new Int16Array(bytes.buffer);
  
  // The API returns raw PCM 16-bit mono at 24kHz usually
  const sampleRate = 24000;
  const numChannels = 1;
  
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}
