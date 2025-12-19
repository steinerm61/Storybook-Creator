import React, { useState } from 'react';
import { Sparkles, BookOpen, Image as ImageIcon, Loader2 } from 'lucide-react';
import { generateIllustration } from '../services/geminiService';

interface BookCoverProps {
  onSubmit: (topic: string, audience: string, style: string, wishes: string, coverImage?: string) => void;
  isLoading: boolean;
}

const BookCover: React.FC<BookCoverProps> = ({ onSubmit, isLoading }) => {
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('Kinder (6-8 Jahre)');
  const [style, setStyle] = useState('Frei wählbar');
  const [wishes, setWishes] = useState('');
  
  // Preview State
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (topic.trim()) {
      onSubmit(topic, audience, style, wishes, previewImage || undefined);
    }
  };

  const handleGeneratePreview = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    
    setIsPreviewLoading(true);
    try {
      const prompt = `A captivating children's book cover illustration. Topic: "${topic}". Visual Style: ${style}. ${wishes ? `Details: ${wishes}` : ''}. No text on image.`;
      // We pass a generic character description since it's not defined yet
      const img = await generateIllustration(prompt, style, "Main character fitting the topic");
      setPreviewImage(img);
    } catch (error) {
      console.error("Preview generation failed:", error);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center h-full w-full p-4 overflow-y-auto">
      {/* Spine/Back - Light Stone/Sand */}
      <div className="bg-[#e6e0d4] rounded-r-xl rounded-l-md shadow-2xl max-w-4xl w-full p-1 border-l-4 border-[#d6d0c4] my-auto flex flex-col md:flex-row min-h-[500px]">
        
        {/* Left Side: Form */}
        <div className="flex-1 bg-paper p-8 flex flex-col items-center border-r border-[#e6e0d4] relative overflow-hidden md:rounded-l-lg z-10">
           {/* Ornate corners */}
          <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-stone-300 rounded-tl-lg"></div>
          
          <div className="mb-6 flex items-center gap-3">
             <BookOpen size={32} className="text-amber-700/80" />
             <h1 className="text-2xl font-serif font-bold text-stone-800">
              Magic Storybook
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="w-full space-y-4">
            <div className="space-y-1">
              <label htmlFor="topic" className="block text-xs uppercase tracking-wider text-stone-500 font-semibold">
                Worum soll es gehen?
              </label>
              <input
                id="topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="z.B. Ein kleiner Drache lernt fliegen"
                className="w-full bg-white border border-stone-300 text-stone-800 placeholder-stone-400 rounded-md px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-400 font-serif shadow-sm"
                disabled={isLoading}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                <label htmlFor="audience" className="block text-xs uppercase tracking-wider text-stone-500 font-semibold">
                    Zielgruppe
                </label>
                <select
                    id="audience"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="w-full bg-white border border-stone-300 text-stone-800 rounded-md px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-400 font-serif appearance-none shadow-sm"
                    disabled={isLoading}
                >
                    <option value="Kleinkinder (3-5 Jahre)">Kleinkinder (3-5 Jahre)</option>
                    <option value="Kinder (6-8 Jahre)">Kinder (6-8 Jahre)</option>
                    <option value="Jugendliche (9-12 Jahre)">Jugendliche (9-12 Jahre)</option>
                    <option value="Erwachsene">Erwachsene</option>
                </select>
                </div>

                <div className="space-y-1">
                <label htmlFor="style" className="block text-xs uppercase tracking-wider text-stone-500 font-semibold">
                    Bildstil
                </label>
                <select
                    id="style"
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className="w-full bg-white border border-stone-300 text-stone-800 rounded-md px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-400 font-serif appearance-none shadow-sm"
                    disabled={isLoading}
                >
                    <option value="Frei wählbar">Frei wählbar</option>
                    <option value="Aquarell / Wasserfarben">Aquarell</option>
                    <option value="Buntstiftzeichnung">Buntstift</option>
                    <option value="3D Render / Pixar Style">3D Render</option>
                    <option value="Comic / Cartoon">Comic</option>
                    <option value="Ölgemälde">Ölgemälde</option>
                    <option value="Pixel Art">Pixel Art</option>
                    <option value="Realistisch">Realistisch</option>
                </select>
                </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-baseline">
                <label htmlFor="wishes" className="block text-xs uppercase tracking-wider text-stone-500 font-semibold">
                    Details
                </label>
                {!previewImage && topic.trim() && (
                    <button
                        onClick={handleGeneratePreview}
                        disabled={isPreviewLoading || isLoading}
                        className="text-xs text-amber-600 hover:text-amber-700 font-medium flex items-center gap-1 transition-colors"
                        type="button"
                    >
                        {isPreviewLoading ? <Loader2 size={12} className="animate-spin" /> : <ImageIcon size={12} />}
                        Cover-Vorschau
                    </button>
                )}
              </div>
              <textarea
                id="wishes"
                value={wishes}
                onChange={(e) => setWishes(e.target.value)}
                placeholder="z.B. Der Drache soll grün sein..."
                className="w-full bg-white border border-stone-300 text-stone-800 placeholder-stone-400 rounded-md px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-400 font-serif resize-none h-20 shadow-sm"
                disabled={isLoading}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || !topic.trim()}
              className="w-full mt-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold py-3 px-4 rounded-md transition-all transform hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-md"
            >
              {isLoading ? (
                <>
                  <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
                  <span>Zaubere Geschichte...</span>
                </>
              ) : (
                <>
                  <Sparkles size={20} />
                  <span>Buch erstellen</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Side: Preview / Visual */}
        <div className="hidden md:flex flex-1 bg-stone-200 md:rounded-r-lg relative items-center justify-center overflow-hidden group">
            {previewImage ? (
                <>
                    <img 
                        src={previewImage} 
                        alt="Cover Preview" 
                        className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex flex-col justify-end p-6">
                        <h3 className="text-white font-serif font-bold text-2xl drop-shadow-md line-clamp-2">{topic}</h3>
                        <p className="text-white/80 text-sm font-sans">{audience}</p>
                        <button 
                            onClick={() => setPreviewImage(null)}
                            className="absolute top-4 right-4 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full transition-colors opacity-0 group-hover:opacity-100"
                            title="Vorschau entfernen"
                        >
                            <ImageIcon size={16} />
                        </button>
                    </div>
                </>
            ) : (
                <div className="text-center p-8 opacity-40">
                    <div className="w-32 h-40 border-4 border-dashed border-stone-400 rounded-lg mx-auto mb-4 flex items-center justify-center">
                        {isPreviewLoading ? (
                             <Loader2 size={40} className="text-stone-400 animate-spin" />
                        ) : (
                             <BookOpen size={40} className="text-stone-400" />
                        )}
                    </div>
                    <p className="font-serif text-stone-500 italic">
                        {isPreviewLoading ? "Generiere Vorschau..." : "Dein Cover erscheint hier"}
                    </p>
                </div>
            )}
            
             {/* Texture Overlay */}
             <div className="absolute inset-0 pointer-events-none mix-blend-multiply opacity-10 bg-repeat" style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23noise)' opacity='1'/%3E%3C/svg%3E")` }}></div>
        </div>
      </div>
    </div>
  );
};

export default BookCover;