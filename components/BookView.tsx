import React, { useState, useEffect, useMemo, useRef } from 'react';
import { StoryStructure } from '../types';
import { ChevronLeft, ChevronRight, RefreshCw, Edit2, Check, X, RotateCcw, Home, Globe, Languages, Share2, Download, Volume2, Square, VolumeX, ZoomIn, ZoomOut, FileCode } from 'lucide-react';
import { generateSpeech, decodeAudioData } from '../services/geminiService';

interface BookViewProps {
  story: StoryStructure;
  currentPageIndex: number; // -1 = Cover, 0..N-1 = Pages, N = Back
  currentImage: string | null;
  isImageLoading: boolean;
  onNextPage: () => void;
  onPrevPage: () => void;
  onReset: () => void;
  onRestart: () => void;
  onUpdateText: (text: string) => void;
  onRegenerateImage: (prompt: string) => void;
  onTranslate: (lang: string) => Promise<void>;
  onExportPDF: () => void;
  onExportHTML: () => void;
  onShare: () => void;
}

const SUPPORTED_LANGUAGES = [
  { code: 'de', name: 'Deutsch' },
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
  { code: 'es', name: 'Español' },
  { code: 'it', name: 'Italiano' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'pl', name: 'Polski' },
  { code: 'uk', name: 'Українська' },
];

const AVAILABLE_VOICES = [
  { id: 'Puck', name: 'Puck (Verspielt)' },
  { id: 'Kore', name: 'Kore (Sanft)' },
  { id: 'Fenrir', name: 'Fenrir (Tief)' },
  { id: 'Charon', name: 'Charon (Dunkel)' },
  { id: 'Zephyr', name: 'Zephyr (Klar)' },
];

const BookView: React.FC<BookViewProps> = ({
  story,
  currentPageIndex,
  currentImage,
  isImageLoading,
  onNextPage,
  onPrevPage,
  onReset,
  onRestart,
  onUpdateText,
  onRegenerateImage,
  onTranslate,
  onExportPDF,
  onExportHTML,
  onShare,
}) => {
  const totalPages = story.pages.length;
  
  // Derived state
  const isCover = currentPageIndex === -1;
  const isBackCover = currentPageIndex === totalPages;
  const isStoryPage = !isCover && !isBackCover;

  // Edit states
  const [isEditingText, setIsEditingText] = useState(false);
  const [editText, setEditText] = useState('');
  const [isEditingImage, setIsEditingImage] = useState(false);
  const [editImagePrompt, setEditImagePrompt] = useState('');
  
  // Translate states
  const [showTranslateMenu, setShowTranslateMenu] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  // Audio states
  const [selectedVoice, setSelectedVoice] = useState('Puck');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  
  // Zoom state
  const [zoomLevel, setZoomLevel] = useState(1);

  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Clean up audio when unmounting or changing pages
  const stopAudio = () => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch (e) {
        // ignore if already stopped
      }
      audioSourceRef.current = null;
    }
    setIsPlaying(false);
    setIsAudioLoading(false);
  };

  useEffect(() => {
    // Stop audio when page changes
    stopAudio();
    
    // Reset edit states
    setIsEditingText(false);
    setIsEditingImage(false);
    setShowTranslateMenu(false);
    setShowVoiceMenu(false);

    if (isStoryPage) {
      setEditText(story.pages[currentPageIndex].text);
      setEditImagePrompt(story.pages[currentPageIndex].imagePrompt);
    } else if (isCover) {
      setEditImagePrompt(story.coverImagePrompt);
    }
  }, [currentPageIndex, story, isStoryPage, isCover]);

  // Handle Audio Playback
  const handlePlayAudio = async () => {
    if (isPlaying) {
      stopAudio();
      return;
    }

    if (!isStoryPage) return;

    const textToRead = story.pages[currentPageIndex].text;
    if (!textToRead) return;

    setIsAudioLoading(true);
    
    try {
      // Initialize AudioContext on user gesture
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
            sampleRate: 24000 
        });
      }

      // Resume context if suspended (browser policy)
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      const base64Audio = await generateSpeech(textToRead, selectedVoice);
      
      if (base64Audio && audioContextRef.current) {
        const audioBuffer = await decodeAudioData(base64Audio, audioContextRef.current);
        
        // Stop any previous source
        stopAudio();

        const source = audioContextRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContextRef.current.destination);
        
        source.onended = () => {
          setIsPlaying(false);
          audioSourceRef.current = null;
        };

        audioSourceRef.current = source;
        source.start();
        setIsPlaying(true);
      }
    } catch (error) {
      console.error("Failed to play audio", error);
    } finally {
      setIsAudioLoading(false);
    }
  };

  const handleSaveText = () => {
    stopAudio(); // Stop audio if text changes
    onUpdateText(editText);
    setIsEditingText(false);
  };

  const handleRegenerateClick = () => {
    onRegenerateImage(editImagePrompt);
    setIsEditingImage(false);
  };

  const handleTranslateClick = async (langName: string) => {
    stopAudio(); // Stop audio if translating
    setIsTranslating(true);
    setShowTranslateMenu(false);
    await onTranslate(langName);
    setIsTranslating(false);
  };

  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.2, 2.0));
  };

  const handleZoomOut = () => {
    setZoomLevel(prev => Math.max(prev - 0.2, 0.6));
  };

  // --- COVER THEME LOGIC ---
  const theme = useMemo(() => {
    const s = (story.visualStyle || '').toLowerCase();
    
    // Comic / Cartoon
    if (s.includes('comic') || s.includes('cartoon')) {
      return {
        container: 'bg-yellow-400',
        pattern: 'bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-yellow-300 to-yellow-500 [background-image:radial-gradient(#00000018_1.5px,transparent_1.5px),_linear-gradient(to_bottom_right,_#fbbf24,_#f59e0b)] [background-size:20px_20px,100%_100%]',
        border: 'border-[6px] border-black shadow-[10px_10px_0px_0px_rgba(0,0,0,1)]',
        title: 'font-sans font-black tracking-tight text-black uppercase drop-shadow-[4px_4px_0px_rgba(255,255,255,1)] transform -rotate-1',
        subtitle: 'font-sans font-bold text-black/80 bg-white inline-block px-3 py-1 rotate-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.2)]',
        iconColor: 'text-black',
        divider: 'h-2 bg-black w-32 skew-x-12',
        layoutType: 'comic'
      };
    }
    
    // Watercolor
    if (s.includes('aquarell') || s.includes('wasser')) {
      return {
        container: 'bg-[#fffaf0]',
        pattern: 'bg-[url("https://www.transparenttextures.com/patterns/watercolor.png")] bg-blend-multiply',
        border: 'border-[12px] border-double border-indigo-200/60 rounded-sm outline outline-1 outline-indigo-100',
        title: 'font-serif italic text-indigo-900/80 drop-shadow-sm',
        subtitle: 'font-serif text-indigo-400 tracking-[0.2em] uppercase text-xs',
        iconColor: 'text-indigo-300',
        divider: 'h-px bg-gradient-to-r from-transparent via-indigo-200 to-transparent w-40',
        layoutType: 'soft'
      };
    }

    // 3D / Pixar / Modern
    if (s.includes('3d') || s.includes('render') || s.includes('pixar')) {
      return {
        container: 'bg-gradient-to-br from-blue-600 to-violet-700',
        pattern: 'bg-[radial-gradient(circle_at_top_right,_rgba(255,255,255,0.2),transparent_70%)]',
        border: 'border border-white/20 shadow-2xl rounded-2xl ring-1 ring-white/30 ring-inset backdrop-blur-xl',
        title: 'font-sans font-extrabold text-transparent bg-clip-text bg-gradient-to-b from-white to-blue-200 drop-shadow-[0_2px_10px_rgba(0,0,0,0.3)]',
        subtitle: 'font-sans font-medium text-blue-100/90 tracking-wide uppercase text-sm',
        iconColor: 'text-white/80',
        divider: 'h-1.5 w-24 bg-gradient-to-r from-blue-400 to-violet-400 rounded-full shadow-lg',
        layoutType: 'modern'
      };
    }

    // Pixel Art
    if (s.includes('pixel')) {
      return {
        container: 'bg-slate-900',
        pattern: 'bg-[linear-gradient(45deg,#0f172a_25%,#1e293b_25%,#1e293b_50%,#0f172a_50%,#0f172a_75%,#1e293b_75%,#1e293b_100%)] bg-[length:20px_20px]',
        border: 'border-4 border-green-500 shadow-[0_0_0_4px_#0f172a,0_0_0_8px_#22c55e]',
        title: 'font-mono font-bold text-green-400 tracking-tighter leading-tight drop-shadow-[4px_4px_0_#064e3b]',
        subtitle: 'font-mono text-green-300 text-xs uppercase tracking-widest bg-green-900/50 px-2 py-1',
        iconColor: 'text-green-500',
        divider: 'h-2 w-full bg-green-500/20 border-b-4 border-green-500 border-dashed',
        layoutType: 'pixel'
      };
    }

    // Oil / Classic
    if (s.includes('öl') || s.includes('gemälde') || s.includes('realistisch')) {
         return {
            container: 'bg-[#2a2420]',
            pattern: 'bg-[radial-gradient(circle,_rgba(255,255,255,0.05)_1px,_transparent_1px)] bg-[length:20px_20px]',
            border: 'border-4 border-[#855e42] outline outline-2 outline-[#5c4033] shadow-[inset_0_0_40px_rgba(0,0,0,0.8)]',
            title: 'font-serif font-bold text-[#e6dcc8] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]',
            subtitle: 'font-serif italic text-[#c2a88d]',
            iconColor: 'text-[#855e42]',
            divider: 'h-0.5 w-1/2 bg-gradient-to-r from-transparent via-[#855e42] to-transparent',
            layoutType: 'classic'
         };
    }

    // Default Fallback
    return {
      container: 'bg-indigo-950',
      pattern: 'bg-gradient-to-br from-white/5 to-transparent',
      border: 'border-[3px] border-amber-500/50 outline outline-2 outline-offset-4 outline-amber-500/30 rounded-sm',
      title: 'font-serif font-bold text-amber-400 drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]',
      subtitle: 'font-serif italic text-amber-200/80',
      iconColor: 'text-amber-400/60',
      divider: 'w-32 h-1 bg-gradient-to-r from-transparent via-amber-500 to-transparent',
      layoutType: 'classic'
    };
  }, [story.visualStyle]);


  // Layout Logic
  const renderContent = () => {
    // --- BACK COVER ---
    if (isBackCover) {
      return (
        <>
          {/* Left Side - Back Cover pattern */}
          <div className="flex-1 bg-amber-900/10 rounded-l-md relative overflow-hidden border-r border-stone-200/50 shadow-spine-left paper-texture flex items-center justify-center">
            <div className="p-12 text-center opacity-40">
               <div className="w-32 h-32 mx-auto border-4 border-amber-900/20 rounded-full flex items-center justify-center mb-4">
                 <Home size={48} className="text-amber-900/40" />
               </div>
            </div>
          </div>
          
          {/* Right Side - The End & Actions */}
          <div className="flex-1 bg-paper rounded-r-md relative border-l border-stone-300/20 shadow-spine-right paper-texture flex flex-col items-center justify-center p-12 text-center">
             <h2 className="text-4xl font-serif font-bold text-stone-800 mb-2">Ende</h2>
             <div className="w-16 h-1 bg-amber-500 mb-8"></div>
             <p className="text-stone-600 font-sans mb-8">
               Wir hoffen, dir hat die Geschichte gefallen!
             </p>
             
             <div className="flex flex-col gap-3 w-full max-w-xs">
               <div className="grid grid-cols-2 gap-3 w-full">
                  <button 
                    onClick={onExportHTML}
                    className="flex items-center justify-center gap-2 px-4 py-3 bg-amber-100 text-amber-800 rounded-lg hover:bg-amber-200 transition-all shadow-sm font-medium text-sm"
                  >
                    <FileCode size={16} />
                    <span>Web-Buch</span>
                  </button>
                  <button 
                    onClick={onExportPDF}
                    className="flex items-center justify-center gap-2 px-4 py-3 bg-amber-100 text-amber-800 rounded-lg hover:bg-amber-200 transition-all shadow-sm font-medium text-sm"
                  >
                    <Download size={16} />
                    <span>PDF</span>
                  </button>
               </div>

               <button 
                 onClick={onRestart}
                 className="flex items-center justify-center gap-2 px-6 py-3 bg-stone-800 text-amber-50 rounded-lg hover:bg-stone-700 transition-all shadow-md"
               >
                 <RotateCcw size={18} />
                 <span>Nochmal lesen</span>
               </button>
               <button 
                 onClick={onReset}
                 className="flex items-center justify-center gap-2 px-6 py-3 bg-amber-600 text-white rounded-lg hover:bg-amber-500 transition-all shadow-md"
               >
                 <RefreshCw size={18} />
                 <span>Neue Geschichte</span>
               </button>
             </div>
          </div>
        </>
      );
    }

    // --- COVER & STORY PAGES ---
    return (
      <>
        {/* LEFT PAGE (Image) */}
        <div className={`flex-1 rounded-l-md relative overflow-hidden border-r border-stone-200/50 shadow-spine-left flex items-center justify-center group/image ${isCover ? 'bg-stone-900' : 'bg-paper paper-texture'}`}>
          <div className={`absolute inset-0 p-6 md:p-8 flex items-center justify-center`}>
            <div className={`relative w-full h-full rounded-sm overflow-hidden flex items-center justify-center ${isCover ? 'shadow-2xl border-0' : 'border-4 border-white shadow-inner bg-stone-100'}`}>
              
              {currentImage ? (
                <img 
                  src={currentImage} 
                  alt="Illustration" 
                  className="w-full h-full object-cover transition-opacity duration-700 animate-in fade-in"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-stone-300 space-y-4">
                   {isImageLoading ? (
                     <div className="relative">
                       <div className="w-12 h-12 border-4 border-stone-200 border-t-amber-500 rounded-full animate-spin"></div>
                     </div>
                   ) : (
                     <div className="text-center p-4">
                       <p className="text-sm">Bild wird geladen...</p>
                     </div>
                   )}
                </div>
              )}

              {/* Loading Overlay */}
              {isImageLoading && currentImage && (
                <div className="absolute inset-0 bg-white/50 backdrop-blur-sm flex items-center justify-center z-10">
                   <div className="w-10 h-10 border-4 border-white border-t-amber-600 rounded-full animate-spin shadow-lg"></div>
                </div>
              )}
              
              {/* Regenerate Button (Hover) */}
              {!isImageLoading && (
                <button 
                  onClick={() => setIsEditingImage(true)}
                  className="absolute bottom-4 right-4 bg-white/90 hover:bg-white text-stone-800 p-2 rounded-full shadow-lg opacity-0 group-hover/image:opacity-100 transition-opacity transform translate-y-2 group-hover/image:translate-y-0 z-10"
                  title="Bild neu generieren"
                >
                  <RefreshCw size={16} />
                </button>
              )}
            </div>
          </div>
          
          {/* Image Edit Modal/Overlay */}
          {isEditingImage && (
            <div className="absolute inset-0 z-20 bg-stone-900/90 p-6 flex flex-col justify-center items-center animate-in fade-in duration-200">
               <h3 className="text-white font-sans font-bold mb-2">Bild bearbeiten</h3>
               <textarea 
                  value={editImagePrompt}
                  onChange={(e) => setEditImagePrompt(e.target.value)}
                  className="w-full h-32 bg-stone-800 text-stone-200 p-3 rounded-md border border-stone-600 focus:border-amber-500 focus:outline-none text-sm mb-4 resize-none"
                  placeholder="Beschreibe das Bild..."
               />
               <div className="flex gap-2">
                 <button 
                   onClick={() => setIsEditingImage(false)}
                   className="px-4 py-2 rounded-md bg-stone-700 text-stone-300 hover:bg-stone-600 text-sm"
                 >
                   Abbrechen
                 </button>
                 <button 
                   onClick={handleRegenerateClick}
                   className="px-4 py-2 rounded-md bg-amber-600 text-white hover:bg-amber-500 text-sm flex items-center gap-2"
                 >
                   <RefreshCw size={14} />
                   Generieren
                 </button>
               </div>
            </div>
          )}
        </div>

        {/* RIGHT PAGE (Content) */}
        <div className={`flex-1 rounded-r-md relative border-l border-stone-300/20 shadow-spine-right flex flex-col ${isCover ? `${theme.container} text-amber-100` : 'bg-paper paper-texture'}`}>
          
          {isCover ? (
            // COVER LAYOUT (Dynamic Style)
            <div className={`flex-1 p-8 md:p-12 flex flex-col justify-center items-center text-center m-2 md:m-4 ${theme.border} relative ${theme.pattern}`}>
               
               {/* Corner Ornaments (Only for classic/watercolor) */}
               {(theme.layoutType === 'classic' || theme.layoutType === 'soft') && (
                 <>
                   <div className="absolute top-2 left-2 w-16 h-16 border-t-4 border-l-4 border-current opacity-30 rounded-tl-xl"></div>
                   <div className="absolute top-2 right-2 w-16 h-16 border-t-4 border-r-4 border-current opacity-30 rounded-tr-xl"></div>
                   <div className="absolute bottom-2 left-2 w-16 h-16 border-b-4 border-l-4 border-current opacity-30 rounded-bl-xl"></div>
                   <div className="absolute bottom-2 right-2 w-16 h-16 border-b-4 border-r-4 border-current opacity-30 rounded-br-xl"></div>
                 </>
               )}

               <div className="mb-auto mt-12">
                 <Languages size={40} className={`${theme.iconColor} mb-4 mx-auto`} />
                 <span className={`text-xs ${theme.subtitle} uppercase`}>Magic Storybook</span>
               </div>
               
               <h1 className={`${theme.title} text-4xl md:text-5xl lg:text-6xl leading-tight mb-6 px-2 break-words max-w-full`}>
                 {story.title}
               </h1>
               
               <div className={`${theme.divider} mb-8`}></div>
               
               <p className={`${theme.subtitle} text-xl`}>
                 Eine Geschichte für Dich
               </p>
               
               <div className="mt-auto mb-12 opacity-80">
                 {theme.layoutType === 'comic' ? (
                    <div className="bg-black text-white px-4 py-1 font-black text-xs uppercase rotate-[-2deg] border-2 border-white shadow-lg">
                      Start!
                    </div>
                 ) : (
                   <div className={`flex items-center justify-center gap-2 ${theme.iconColor}`}>
                      <span className="h-px w-12 bg-current opacity-50"></span>
                      <span className="text-2xl animate-pulse">✦</span>
                      <span className="h-px w-12 bg-current opacity-50"></span>
                   </div>
                 )}
               </div>
            </div>
          ) : (
            // STORY PAGE LAYOUT
            <div className="flex-1 p-8 md:p-12 lg:p-16 flex flex-col justify-center relative group/text">
               
               {/* Toolbar: Audio, Edit & Translate - ALWAYS VISIBLE for accessibility */}
               {!isEditingText && (
                 <div className="absolute top-8 right-8 flex gap-2 opacity-100 transition-opacity z-20">
                    
                    {/* Audio/TTS Controls */}
                    <div className="relative flex gap-1 items-center bg-white/80 backdrop-blur-sm rounded-lg px-1 border border-stone-200 shadow-sm">
                      <button 
                        onClick={() => setShowVoiceMenu(!showVoiceMenu)}
                        className="text-stone-500 hover:text-amber-600 p-2 transition-colors text-xs font-medium flex items-center gap-1"
                        title="Stimme wählen"
                      >
                        {AVAILABLE_VOICES.find(v => v.id === selectedVoice)?.name.split(' ')[0]}
                      </button>

                      <div className="w-px h-4 bg-stone-300/50"></div>

                      <button 
                        onClick={handlePlayAudio}
                        className={`p-2 transition-colors rounded-md ${isPlaying ? 'text-amber-600 bg-amber-50' : 'text-stone-500 hover:text-amber-600 hover:bg-stone-100'}`}
                        title={isPlaying ? "Stop" : "Vorlesen"}
                        disabled={isAudioLoading}
                      >
                        {isAudioLoading ? (
                          <div className="w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
                        ) : isPlaying ? (
                          <Square size={16} className="fill-current" />
                        ) : (
                          <Volume2 size={16} />
                        )}
                      </button>

                       {/* Voice Menu */}
                       {showVoiceMenu && (
                        <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-stone-200 rounded-lg shadow-xl z-50 py-1 animate-in fade-in zoom-in-95 duration-100">
                          <div className="px-3 py-2 border-b border-stone-100 text-xs font-semibold text-stone-500">Vorlesestimme</div>
                          {AVAILABLE_VOICES.map(voice => (
                            <button
                              key={voice.id}
                              onClick={() => {
                                setSelectedVoice(voice.id);
                                setShowVoiceMenu(false);
                                stopAudio(); // Stop current audio when voice changes
                              }}
                              className={`w-full text-left px-4 py-2 text-sm transition-colors flex items-center justify-between ${selectedVoice === voice.id ? 'bg-amber-50 text-amber-700 font-medium' : 'text-stone-700 hover:bg-stone-50'}`}
                            >
                              <span>{voice.name}</span>
                              {selectedVoice === voice.id && <Check size={12} />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Translate & Edit Controls */}
                    <div className="flex gap-1 bg-white/80 backdrop-blur-sm rounded-lg px-1 border border-stone-200 shadow-sm">
                        <div className="relative">
                        <button 
                            onClick={() => setShowTranslateMenu(!showTranslateMenu)}
                            className="text-stone-500 hover:text-amber-600 p-2 transition-colors rounded-md hover:bg-stone-100"
                            title="Text übersetzen"
                            disabled={isTranslating}
                        >
                            {isTranslating ? <div className="w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" /> : <Globe size={16} />}
                        </button>
                        {/* Translate Menu */}
                        {showTranslateMenu && (
                            <div className="absolute right-0 top-full mt-2 w-40 bg-white border border-stone-200 rounded-lg shadow-xl z-50 py-1 animate-in fade-in zoom-in-95 duration-100">
                            <div className="px-3 py-2 border-b border-stone-100 text-xs font-semibold text-stone-500">Sprache wählen</div>
                            {SUPPORTED_LANGUAGES.map(lang => (
                                <button
                                key={lang.code}
                                onClick={() => handleTranslateClick(lang.name)}
                                className="w-full text-left px-4 py-2 text-sm text-stone-700 hover:bg-amber-50 hover:text-amber-700 transition-colors"
                                >
                                {lang.name}
                                </button>
                            ))}
                            </div>
                        )}
                        </div>
                        
                        <div className="w-px h-4 bg-stone-300/50 self-center"></div>

                        <button 
                        onClick={() => setIsEditingText(true)}
                        className="text-stone-500 hover:text-amber-600 p-2 transition-colors rounded-md hover:bg-stone-100"
                        title="Text bearbeiten"
                        >
                        <Edit2 size={16} />
                        </button>
                    </div>
                 </div>
               )}

               <div className="w-full flex justify-end mb-8">
                  <span className="text-[10px] font-sans font-bold tracking-[0.2em] text-stone-400 uppercase">
                    Seite {currentPageIndex + 1}
                  </span>
               </div>

               {isEditingText ? (
                 <div className="flex flex-col gap-3">
                   <textarea 
                     value={editText}
                     onChange={(e) => setEditText(e.target.value)}
                     className="w-full h-64 p-4 bg-stone-50 border border-amber-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-200 font-sans text-lg text-stone-800 leading-relaxed resize-none shadow-inner"
                   />
                   <div className="flex justify-end gap-2">
                     <button 
                       onClick={() => setIsEditingText(false)}
                       className="p-2 rounded-full bg-stone-200 text-stone-600 hover:bg-stone-300"
                       title="Abbrechen"
                     >
                       <X size={18} />
                     </button>
                     <button 
                       onClick={handleSaveText}
                       className="p-2 rounded-full bg-amber-500 text-white hover:bg-amber-400"
                       title="Speichern"
                     >
                       <Check size={18} />
                     </button>
                   </div>
                 </div>
               ) : (
                <div className="prose prose-stone prose-lg max-w-none">
                  <p className="font-sans text-stone-800 leading-relaxed text-lg md:text-xl lg:text-2xl drop-cap whitespace-pre-wrap">
                    {story.pages[currentPageIndex].text}
                  </p>
                </div>
               )}
            </div>
          )}

          {/* Page Number (Only on Story Pages) */}
          {!isCover && (
            <div className="h-16 flex items-center justify-end px-8">
               <span className="font-serif text-stone-500 font-bold">{currentPageIndex + 1}</span>
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="h-screen w-full bg-stone-900 flex flex-col overflow-hidden relative">
      
      {/* Fixed Top Toolbar */}
      <div className="fixed top-4 right-4 z-50 flex gap-2">
         
         {/* Zoom Controls Group */}
         <div className="flex items-center bg-stone-800/90 backdrop-blur-sm border border-stone-600 rounded-full p-1 mr-2 shadow-lg">
            <button 
              onClick={handleZoomOut}
              className="p-1.5 text-stone-300 hover:text-white hover:bg-stone-700 rounded-full transition-colors"
              title="Verkleinern"
            >
              <ZoomOut size={14} />
            </button>
            <span className="text-[10px] font-mono text-stone-400 w-8 text-center select-none">{Math.round(zoomLevel * 100)}%</span>
            <button 
              onClick={handleZoomIn}
              className="p-1.5 text-stone-300 hover:text-white hover:bg-stone-700 rounded-full transition-colors"
              title="Vergrößern"
            >
              <ZoomIn size={14} />
            </button>
         </div>

         <button 
            onClick={onShare}
            className="flex items-center gap-2 px-4 py-2 bg-stone-800/80 hover:bg-stone-700 text-stone-200 text-xs rounded-full backdrop-blur-sm border border-stone-600 transition-all shadow-lg"
            title="Buch teilen (Link kopieren)"
          >
            <Share2 size={14} />
            <span className="hidden sm:inline">Teilen</span>
          </button>

          <button 
            onClick={onExportHTML}
            className="flex items-center gap-2 px-4 py-2 bg-stone-800/80 hover:bg-stone-700 text-stone-200 text-xs rounded-full backdrop-blur-sm border border-stone-600 transition-all shadow-lg"
            title="Als Web-Buch speichern (HTML)"
          >
            <FileCode size={14} />
            <span className="hidden sm:inline">Web-Buch</span>
          </button>

         <button 
            onClick={onExportPDF}
            className="flex items-center gap-2 px-4 py-2 bg-stone-800/80 hover:bg-stone-700 text-stone-200 text-xs rounded-full backdrop-blur-sm border border-stone-600 transition-all shadow-lg"
            title="Als PDF herunterladen"
          >
            <Download size={14} />
            <span className="hidden sm:inline">PDF</span>
          </button>
          
          <button 
            onClick={onReset}
            className="flex items-center gap-2 px-4 py-2 bg-stone-800/80 hover:bg-stone-700 text-stone-200 text-xs rounded-full backdrop-blur-sm border border-stone-600 transition-all shadow-lg"
          >
            <RefreshCw size={14} />
            <span className="hidden sm:inline">Neu</span>
          </button>
      </div>

      {/* Scrollable Content Area */}
      <div className="flex-1 w-full overflow-auto flex flex-col items-center">
        <div 
           className="flex flex-col items-center justify-center min-h-[800px] w-full p-4 md:p-8 transition-transform duration-200 origin-top"
           style={{ transform: `scale(${zoomLevel})`, marginBottom: `${(zoomLevel - 1) * 400}px` }} // Add margin bottom to allow scrolling to bottom when zoomed
        >
            {/* Header Title (Only visible if not on Cover) */}
            {!isCover && !isBackCover && (
              <div className="mb-6 text-center z-10 animate-fade-in w-full">
                <h2 className="text-amber-100/80 font-serif text-xl tracking-widest uppercase mb-1 truncate max-w-xl mx-auto">{story.title}</h2>
                <div className="w-16 h-px bg-amber-500/50 mx-auto"></div>
              </div>
            )}

            {/* The Book Container */}
            <div className="relative w-full max-w-6xl aspect-[3/2] md:aspect-[2/1] bg-stone-800 rounded-lg shadow-book flex transition-all duration-500 ease-in-out shrink-0">
              
              {/* Binding/Cover Edge Background */}
              <div className={`absolute inset-0 rounded-lg transform scale-[1.01] -z-10 ${isCover && (theme.layoutType === 'comic' ? 'bg-yellow-500' : theme.layoutType === 'pixel' ? 'bg-green-900' : 'bg-amber-950')}`}></div>

              {/* Book Pages */}
              {renderContent()}

              {/* Center Spine Gradient Overlay */}
              <div className="absolute left-1/2 top-0 bottom-0 w-16 -ml-8 bg-gradient-to-r from-black/5 via-transparent to-black/10 pointer-events-none rounded-full blur-sm opacity-50"></div>
            </div>

            {/* Navigation Controls */}
            <div className="flex items-center gap-8 mt-8 z-10">
              <button 
                onClick={onPrevPage}
                disabled={currentPageIndex === -1} // Disabled on Cover
                className="p-3 rounded-full bg-stone-800 text-amber-100 hover:bg-stone-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors shadow-lg border border-stone-600"
              >
                <ChevronLeft size={24} />
              </button>
              
              <span className="text-stone-400 font-serif text-sm">
                {isCover ? "Cover" : isBackCover ? "Ende" : `${currentPageIndex + 1} / ${totalPages}`}
              </span>

              <button 
                onClick={onNextPage}
                disabled={isBackCover} // Disabled on Back Cover
                className="p-3 rounded-full bg-stone-800 text-amber-100 hover:bg-stone-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors shadow-lg border border-stone-600"
              >
                <ChevronRight size={24} />
              </button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default BookView;
