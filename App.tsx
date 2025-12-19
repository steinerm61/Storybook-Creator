import React, { useState, useEffect, useCallback } from 'react';
import { AppState, StoryStructure } from './types';
import BookCover from './components/BookCover';
import BookView from './components/BookView';
import { generateStoryText, generateIllustration, translateText } from './services/geminiService';
import { generatePDF } from './services/pdfService';
import { generateOfflineHTML } from './services/htmlExportService';

// Helper to safely encode UTF-8 strings to Base64 for URLs
const serializeStory = (story: StoryStructure): string => {
  try {
    const json = JSON.stringify(story);
    return window.btoa(unescape(encodeURIComponent(json)));
  } catch (e) {
    console.warn("Serialization failed", e);
    return "";
  }
};

// Helper to decode Base64 URL payload back to story object
const deserializeStory = (encoded: string): StoryStructure | null => {
  try {
    const json = decodeURIComponent(escape(window.atob(encoded)));
    return JSON.parse(json);
  } catch (e) {
    console.warn("Deserialization failed", e);
    return null;
  }
};

// Helper to safely update history without crashing in sandboxed environments
const safeUpdateHistory = (url: string, method: 'push' | 'replace' = 'replace') => {
  try {
    // In blob environments or constrained iframes, history manipulation is often blocked
    if (window.location.protocol === 'blob:') return;

    if (method === 'replace') {
      window.history.replaceState(null, '', url);
    } else {
      window.history.pushState(null, '', url);
    }
  } catch (e) {
    console.warn(`History update prevented by environment (${method}):`, e);
  }
};

interface Notification {
  message: string;
  type: 'error' | 'success';
}

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.INPUT);
  const [story, setStory] = useState<StoryStructure | null>(null);
  
  // Page Index: -1 = Cover, 0..N-1 = Pages, N = Back Cover
  const [currentPage, setCurrentPage] = useState(-1);
  
  // Maps page index to base64 image string. Index -1 is cover image.
  const [images, setImages] = useState<Record<number, string>>({});
  const [isImageLoading, setIsImageLoading] = useState(false);
  
  // Notification State
  const [notification, setNotification] = useState<Notification | null>(null);

  // --- 1. URL Handling (Permalink) ---
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const encodedStory = params.get('s');
    
    if (encodedStory && appState === AppState.INPUT) {
      const loadedStory = deserializeStory(encodedStory);
      if (loadedStory) {
        setStory(loadedStory);
        setImages({}); // Images will be lazy-loaded
        setCurrentPage(-1);
        setAppState(AppState.READING);
        setNotification({ message: "Geschichte aus Link geladen!", type: 'success' });
        setTimeout(() => setNotification(null), 4000);
      }
    }
  }, []); // Run only on mount

  // --- 2. Image Generation Effect ---
  // Trigger image generation when page changes or story loads
  useEffect(() => {
    if (appState === AppState.READING && story) {
      const pageIndex = currentPage;
      
      // No image needed for Back Cover (story.pages.length)
      if (pageIndex === story.pages.length) {
        return;
      }

      // If we already have the image, do nothing
      if (images[pageIndex]) {
        return;
      }

      const fetchCurrentPageImage = async () => {
        setIsImageLoading(true);
        try {
          let prompt = "";
          if (pageIndex === -1) {
            prompt = story.coverImagePrompt;
          } else {
            prompt = story.pages[pageIndex].imagePrompt;
          }

          const base64Image = await generateIllustration(
            prompt,
            story.visualStyle,
            story.characterDescription
          );
          setImages(prev => ({ ...prev, [pageIndex]: base64Image }));
        } catch (err) {
          console.error("Failed to generate image for page", pageIndex, err);
          // Error is handled inside generateIllustration (returns placeholder), 
          // but if it bubbles up, we ensure state doesn't lock.
        } finally {
          setIsImageLoading(false);
        }
      };

      fetchCurrentPageImage();
    }
  }, [currentPage, appState, story, images]);

  // --- 3. Handlers ---

  const handleCreateStory = async (topic: string, audience: string, style: string = 'Frei wählbar', wishes: string = '', coverPreview?: string) => {
    setAppState(AppState.GENERATING_STORY);
    setNotification(null);
    
    // Clear any existing share param from URL to start fresh
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('s')) {
         url.searchParams.delete('s');
         safeUpdateHistory(url.toString(), 'replace');
      }
    } catch (e) {
      // Ignore parsing errors
    }

    try {
      const generatedStory = await generateStoryText(topic, audience, style, wishes);
      setStory(generatedStory);
      
      // If a cover preview was generated, use it immediately
      setImages(coverPreview ? { [-1]: coverPreview } : {});
      
      setCurrentPage(-1); // Start at Cover
      setAppState(AppState.READING);
    } catch (err) {
      console.error(err);
      setNotification({ message: "Die Geschichte konnte leider nicht erstellt werden. Bitte versuche es erneut.", type: 'error' });
      setAppState(AppState.INPUT);
    }
  };

  const handleNextPage = () => {
    if (story && currentPage < story.pages.length) {
      setCurrentPage(prev => prev + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > -1) {
      setCurrentPage(prev => prev - 1);
    }
  };

  const handleReset = () => {
    setAppState(AppState.INPUT);
    setStory(null);
    setImages({});
    setCurrentPage(-1);
    // Clear URL param
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('s');
      safeUpdateHistory(url.toString(), 'push');
    } catch (e) {}
  };

  const handleRestartReading = () => {
    setCurrentPage(-1);
  };

  const handleUpdateText = (newText: string) => {
    if (story && currentPage >= 0 && currentPage < story.pages.length) {
      const updatedPages = [...story.pages];
      updatedPages[currentPage] = {
        ...updatedPages[currentPage],
        text: newText
      };
      setStory({ ...story, pages: updatedPages });
    }
  };

  const handleRegenerateImage = async (customPrompt: string) => {
    if (!story) return;
    
    setIsImageLoading(true);
    try {
      // Update the prompt in the story structure so it persists
      if (currentPage === -1) {
         setStory({ ...story, coverImagePrompt: customPrompt });
      } else if (currentPage >= 0 && currentPage < story.pages.length) {
        const updatedPages = [...story.pages];
        updatedPages[currentPage] = {
          ...updatedPages[currentPage],
          imagePrompt: customPrompt
        };
        setStory({ ...story, pages: updatedPages });
      }

      const base64Image = await generateIllustration(
        customPrompt,
        story.visualStyle,
        story.characterDescription
      );
      
      // Force update the image map
      setImages(prev => ({ ...prev, [currentPage]: base64Image }));
    } catch (err) {
      console.error("Failed to regenerate image", err);
      setNotification({ message: "Bild konnte nicht generiert werden.", type: 'error' });
    } finally {
      setIsImageLoading(false);
    }
  };

  const handleTranslatePage = async (targetLanguage: string) => {
    if (!story || currentPage < 0 || currentPage >= story.pages.length) return;

    const currentText = story.pages[currentPage].text;
    
    try {
      const translatedText = await translateText(currentText, targetLanguage);
      handleUpdateText(translatedText);
    } catch (error) {
      console.error("Translation error", error);
    }
  };

  const handleExportPDF = () => {
    if (story) {
      generatePDF(story, images);
    }
  };

  const handleExportHTML = () => {
    if (!story) return;

    try {
      const htmlContent = generateOfflineHTML(story, images);
      const blob = new Blob([htmlContent], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      // Sanitize filename
      const safeTitle = story.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      a.download = `${safeTitle || 'magic-storybook'}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setNotification({ message: "HTML-Buch wurde heruntergeladen!", type: 'success' });
      setTimeout(() => setNotification(null), 3000);
    } catch (e) {
      console.error("Export HTML failed", e);
      setNotification({ message: "Export fehlgeschlagen.", type: 'error' });
    }
  };

  const handleShare = async () => {
    if (!story) return;
    
    // 1. Generate Permalink
    const encoded = serializeStory(story);
    let shareUrl = window.location.href;

    // Check roughly if url will be too long (2KB limit is standard safe zone)
    if (encoded.length > 2000) {
       setNotification({ message: "Die Geschichte ist zu lang für einen Link. Bitte 'Web-Buch' nutzen!", type: 'error' });
       return;
    }

    try {
      const url = new URL(window.location.href);
      url.searchParams.set('s', encoded);
      shareUrl = url.toString();
      
      // Update browser URL silently so copying browser bar also works
      safeUpdateHistory(shareUrl, 'replace');
    } catch (e) {
      console.warn("URL creation failed:", e);
    }

    const shareText = `Sieh dir mein Buch "${story.title}" im Magic Storybook an!`;
    
    // 2. Attempt native share
    if (navigator.share) {
      try {
        await navigator.share({
          title: story.title,
          text: shareText,
          url: shareUrl,
        });
        return; // Shared successfully
      } catch (err) {
        console.log("Share canceled or failed", err);
      }
    }
    
    // 3. Fallback to Clipboard (Modern -> execCommand -> Prompt)
    const performCopy = async () => {
      // Try Modern API first
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(shareUrl);
          setNotification({ message: "Link kopiert!", type: 'success' });
          return;
        }
      } catch (err) {
        console.warn("Clipboard API failed", err);
      }

      // Try execCommand
      try {
        const textArea = document.createElement("textarea");
        textArea.value = shareUrl;
        
        textArea.style.position = "fixed";
        textArea.style.left = "0";
        textArea.style.top = "0";
        textArea.style.opacity = "0";
        textArea.style.pointerEvents = "none";
        textArea.style.zIndex = "-1";
        
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        textArea.setSelectionRange(0, 99999);

        const success = document.execCommand('copy');
        document.body.removeChild(textArea);
        
        if (success) {
           setNotification({ message: "Link kopiert!", type: 'success' });
           return;
        } else {
           throw new Error("execCommand returned false");
        }
      } catch (err) {
         console.warn("execCommand failed", err);
      }

      // Final Fallback: Window Prompt
      try {
         window.prompt("Bitte Link kopieren (Strg+C):", shareUrl);
      } catch (e) {
         setNotification({ message: "Link konnte nicht geteilt werden.", type: 'error' });
      }
    };

    await performCopy();
    setTimeout(() => setNotification(null), 4000);
  };

  return (
    <div className="w-full h-full">
      {/* Notification Toast */}
      {notification && (
        <div 
          className={`fixed top-6 left-1/2 transform -translate-x-1/2 px-6 py-3 rounded-full shadow-2xl z-[100] animate-in fade-in slide-in-from-top-4 font-medium flex items-center gap-2 ${
            notification.type === 'error' ? 'bg-red-600 text-white' : 'bg-stone-800 text-white border border-stone-600'
          }`}
        >
          {notification.message}
        </div>
      )}

      {appState === AppState.INPUT || appState === AppState.GENERATING_STORY ? (
        <BookCover 
          onSubmit={handleCreateStory} 
          isLoading={appState === AppState.GENERATING_STORY} 
        />
      ) : (
        story && (
          <BookView
            story={story}
            currentPageIndex={currentPage}
            currentImage={images[currentPage] || null}
            isImageLoading={isImageLoading}
            onNextPage={handleNextPage}
            onPrevPage={handlePrevPage}
            onReset={handleReset}
            onRestart={handleRestartReading}
            onUpdateText={handleUpdateText}
            onRegenerateImage={handleRegenerateImage}
            onTranslate={handleTranslatePage}
            onExportPDF={handleExportPDF}
            onExportHTML={handleExportHTML}
            onShare={handleShare}
          />
        )
      )}
    </div>
  );
};

export default App;
