import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Loader2, 
  Sparkles, 
  Download,
  RefreshCw,
  ChevronRight,
  User,
  BookOpen,
  Layers,
  History as HistoryIcon,
  Plus,
  ArrowRight,
  Settings,
  FileText,
  Video,
  Tag,
  CheckCircle2
} from 'lucide-react';
import { 
  analyzeStory, 
  generateComicPageImage, 
  generatePublicationAssets,
  StoryAnalysis, 
  Character,
  ComicPage,
  Genre,
  PublicationAssets
} from './services/geminiService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const GENRES: Genre[] = ["Action", "Romance", "Horror", "Fantasy", "Sci-Fi", "Slice of Life"];

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [manualCharacters, setManualCharacters] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<Genre>("Action");
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentStep, setCurrentStep] = useState<'idle' | 'analyzing' | 'drawing' | 'finalizing'>('idle');
  const [pages, setPages] = useState<ComicPage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lockedCharacters, setLockedCharacters] = useState<Character[]>([]);
  const [pubAssets, setPubAssets] = useState<PublicationAssets | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [currentSeed, setCurrentSeed] = useState<number>(Math.floor(Math.random() * 1000000));
  
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [pages, isGenerating]);

  const handleGenerate = async (isContinue: boolean = false) => {
    if (!prompt.trim() && !isContinue) return;

    const actualPrompt = isContinue ? "lanjutkan cerita dari adegan terakhir secara profesional" : prompt;
    
    setIsGenerating(true);
    setError(null);
    setCurrentStep('analyzing');
    setPubAssets(null);

    try {
      const previousContext = pages.length > 0 
        ? `Karakter: ${JSON.stringify(lockedCharacters)}. Kejadian terakhir: ${pages[pages.length-1].analysis.summary}`
        : undefined;

      const storyAnalysis = await analyzeStory(actualPrompt, selectedGenre, previousContext, manualCharacters);
      
      if (pages.length === 0) {
        setLockedCharacters(storyAnalysis.characters);
      } else {
        storyAnalysis.characters = lockedCharacters;
      }
      
      setCurrentStep('drawing');

      // Use the same seed for consistency if continuing, or a new one for a new scene if desired
      // But user requested "Gunakan seed yang sama untuk konsistensi visual"
      const imageUrl = await generateComicPageImage(storyAnalysis, selectedGenre, currentSeed);
      
      const newPage: ComicPage = {
        imageUrl,
        analysis: storyAnalysis,
        seed: currentSeed
      };

      setPages(prev => [...prev, newPage]);
      setPrompt('');
      setCurrentStep('idle');
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Terjadi kesalahan. Silakan coba lagi.");
      setCurrentStep('idle');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenKeyDialog = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      setError(null);
    }
  };

  const handleFinalize = async () => {
    if (pages.length === 0) return;
    setIsGenerating(true);
    setCurrentStep('finalizing');
    try {
      const assets = await generatePublicationAssets(pages);
      setPubAssets(assets);
    } catch (err: any) {
      setError("Gagal membuat aset publikasi.");
    } finally {
      setIsGenerating(false);
      setCurrentStep('idle');
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-[#F0F0F0] font-sans selection:bg-[#F0F0F0] selection:text-[#050505] flex flex-col md:flex-row overflow-hidden">
      
      {/* Sidebar - Studio Controls */}
      <aside className="w-full md:w-80 border-r border-white/5 bg-[#0A0A0A] flex flex-col h-full overflow-y-auto p-6 space-y-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.2)]">
            <Sparkles className="w-6 h-6 text-[#050505]" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">ComicStudio</h1>
            <p className="text-[10px] uppercase tracking-[0.3em] text-white/30 font-black">NVIDIA Powered Engine</p>
          </div>
        </div>

        {/* Configuration Toggle */}
        <button 
          onClick={() => setShowConfig(!showConfig)}
          className="flex items-center justify-between w-full p-4 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 transition-all group"
        >
          <div className="flex items-center gap-3">
            <Settings className="w-4 h-4 opacity-40 group-hover:rotate-90 transition-transform duration-500" />
            <span className="text-xs font-bold uppercase tracking-widest">Konfigurasi</span>
          </div>
          <ChevronRight className={cn("w-4 h-4 opacity-20 transition-transform", showConfig && "rotate-90")} />
        </button>

        <AnimatePresence>
          {showConfig && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden space-y-6"
            >
              <div className="space-y-3">
                <label className="text-[10px] uppercase tracking-widest opacity-40 font-bold">Genre Produksi</label>
                <div className="grid grid-cols-2 gap-2">
                  {GENRES.map(g => (
                    <button 
                      key={g}
                      onClick={() => setSelectedGenre(g)}
                      className={cn(
                        "px-3 py-2 rounded-xl text-[10px] font-bold border transition-all",
                        selectedGenre === g ? "bg-white text-black border-white" : "bg-white/5 border-white/10 opacity-40 hover:opacity-100"
                      )}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] uppercase tracking-widest opacity-40 font-bold">Deskripsi Karakter (Opsional)</label>
                <textarea 
                  placeholder="Contoh: Budi, pria 20th, rambut biru jabrik, jaket kulit hitam..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-[10px] outline-none focus:border-white/30 h-24 resize-none"
                  value={manualCharacters}
                  onChange={(e) => setManualCharacters(e.target.value)}
                  disabled={pages.length > 0}
                />
                {pages.length > 0 && <p className="text-[9px] text-yellow-500/60 italic">Karakter sudah terkunci untuk proyek ini.</p>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Character Sheet */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 opacity-40">
            <User className="w-4 h-4" />
            <h2 className="text-[10px] font-bold uppercase tracking-widest">Karakter Terkunci</h2>
          </div>
          
          {lockedCharacters.length > 0 ? (
            <div className="space-y-3">
              {lockedCharacters.map((char, idx) => (
                <div key={idx} className="p-4 bg-white/5 rounded-2xl border border-white/5 space-y-2 group hover:border-white/20 transition-colors">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white text-sm">{char.name}</span>
                    <span className="text-[9px] px-2 py-0.5 bg-white/10 rounded-full opacity-60">{char.gender}, {char.age}</span>
                  </div>
                  <div className="text-[10px] space-y-1 opacity-50">
                    <p><span className="text-white/30">Rambut:</span> {char.hairStyle} ({char.hairColor})</p>
                    <p><span className="text-white/30">Pakaian:</span> {char.clothing}</p>
                    <p className="line-clamp-2"><span className="text-white/30">Sifat:</span> {char.personality}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 border border-dashed border-white/5 rounded-3xl text-center">
              <p className="text-[10px] opacity-20 italic">Belum ada karakter.</p>
            </div>
          )}
        </section>

        {/* Page History */}
        <section className="space-y-4 flex-1">
          <div className="flex items-center gap-2 opacity-40">
            <HistoryIcon className="w-4 h-4" />
            <h2 className="text-[10px] font-bold uppercase tracking-widest">Daftar Halaman</h2>
          </div>
          <div className="space-y-2">
            {pages.map((page, idx) => (
              <div key={idx} className="flex items-center gap-3 p-2 hover:bg-white/5 rounded-xl transition-colors cursor-pointer group">
                <div className="w-10 h-12 bg-white/5 rounded-lg overflow-hidden flex-shrink-0 border border-white/10">
                  <img src={page.imageUrl} className="w-full h-full object-cover opacity-40 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold truncate">Halaman {idx + 1}</p>
                  <p className="text-[9px] opacity-30 truncate uppercase tracking-tighter">{page.analysis.plotStructure.phase}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {pages.length > 0 && !isGenerating && (
          <button 
            onClick={handleFinalize}
            className="w-full py-4 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_30px_rgba(255,255,255,0.1)]"
          >
            Selesaikan Komik
          </button>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full bg-[#050505]">
        {/* Viewport */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 md:p-12 space-y-16 scroll-smooth">
          {pages.length === 0 && !isGenerating && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-8">
              <div className="relative">
                <div className="w-24 h-24 bg-white/5 rounded-[3rem] flex items-center justify-center">
                  <BookOpen className="w-12 h-12 text-white/10" />
                </div>
                <motion.div 
                  animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                  transition={{ repeat: Infinity, duration: 3 }}
                  className="absolute -top-2 -right-2 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-xl"
                >
                  <Plus className="w-5 h-5 text-black" />
                </motion.div>
              </div>
              <div className="space-y-4">
                <h2 className="text-5xl font-black tracking-tighter leading-none">STUDIO PRODUKSI <br /><span className="text-white/20 italic">KOMIK DIGITAL</span></h2>
                <p className="text-white/30 text-sm leading-relaxed font-medium">
                  Mulai proyek komik profesional Anda. Masukkan premis cerita, pilih genre, 
                  dan biarkan AI Studio mengelola konsistensi karakter serta alur cerita.
                </p>
              </div>
            </div>
          )}

          {pages.map((page, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 60 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-3xl mx-auto space-y-8"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <span className="text-[10px] font-black px-3 py-1 bg-white/10 rounded-full text-white/60">HALAMAN {idx + 1}</span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-20">{page.analysis.plotStructure.phase} // {page.analysis.title}</span>
                </div>
                <button className="p-2 hover:bg-white/10 rounded-full transition-colors opacity-40 hover:opacity-100">
                  <Download className="w-5 h-5" />
                </button>
              </div>
              
              <div className="bg-white p-2 rounded-sm shadow-[0_40px_100px_rgba(0,0,0,0.8)]">
                <img 
                  src={page.imageUrl} 
                  alt={`Comic Page ${idx + 1}`} 
                  className="w-full h-auto block"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {page.analysis.panels.slice(0, 3).map((panel, pIdx) => (
                  <div key={pIdx} className="p-5 bg-white/5 rounded-[2rem] border border-white/5 space-y-3 hover:bg-white/[0.08] transition-colors">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black opacity-30 uppercase tracking-widest">Panel {pIdx + 1}</span>
                      <Layers className="w-3 h-3 opacity-20" />
                    </div>
                    <p className="text-[11px] text-white/70 leading-relaxed font-medium italic">"{panel.actionDescription}"</p>
                    {panel.dialog && (
                      <div className="pt-3 border-t border-white/5">
                        <p className="text-[11px] font-black text-white leading-tight">"{panel.dialog}"</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          ))}

          {/* Publication Assets Display */}
          {pubAssets && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-4xl mx-auto bg-white text-black rounded-[3rem] p-12 space-y-12 shadow-[0_0_100px_rgba(255,255,255,0.1)]"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-black rounded-2xl flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-white" />
                </div>
                <h2 className="text-4xl font-black tracking-tighter">SIAP PUBLIKASI</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                <div className="space-y-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest opacity-40 flex items-center gap-2">
                      <FileText className="w-3 h-3" /> Judul & Deskripsi
                    </label>
                    <h3 className="text-2xl font-black">{pubAssets.catchyTitle}</h3>
                    <p className="text-sm opacity-70 leading-relaxed">{pubAssets.description}</p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest opacity-40 flex items-center gap-2">
                      <Tag className="w-3 h-3" /> Tags / Keywords
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {pubAssets.tags.map(t => (
                        <span key={t} className="px-3 py-1 bg-black/5 rounded-full text-[10px] font-bold">#{t}</span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-8">
                  <div className="space-y-4 p-8 bg-black/5 rounded-[2rem]">
                    <label className="text-[10px] font-black uppercase tracking-widest opacity-40 flex items-center gap-2">
                      <Video className="w-3 h-3" /> Script Storytelling (Video)
                    </label>
                    <p className="text-xs leading-relaxed font-medium whitespace-pre-wrap italic">
                      {pubAssets.storytellingScript}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {isGenerating && (
            <div className="max-w-3xl mx-auto py-32 flex flex-col items-center justify-center space-y-8">
              <div className="relative">
                <div className="w-20 h-20 border-[6px] border-white/5 border-t-white rounded-full animate-spin" />
                <Sparkles className="w-8 h-8 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white animate-pulse" />
              </div>
              <div className="text-center space-y-2">
                <h3 className="text-2xl font-black tracking-tight">
                  {currentStep === 'analyzing' ? 'Menganalisis Storyboard...' : 
                   currentStep === 'drawing' ? 'Merender Halaman Komik...' : 
                   'Menyiapkan Aset Publikasi...'}
                </h3>
                <p className="text-[10px] opacity-30 uppercase tracking-[0.4em] font-bold">
                  Proses Produksi Digital Sedang Berjalan
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="max-w-xl mx-auto p-8 bg-red-500/10 border border-red-500/20 rounded-[2.5rem] text-red-500 text-center font-bold">
              {error}
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-8 border-t border-white/5 bg-[#0A0A0A]">
          <div className="max-w-4xl mx-auto flex flex-col gap-6">
            <div className="relative group">
              <textarea 
                rows={2}
                placeholder="Masukkan premis cerita Anda di sini..."
                className="w-full bg-white/5 border border-white/10 rounded-[2rem] px-8 py-6 outline-none focus:border-white/30 transition-all resize-none pr-48 text-lg font-medium placeholder:opacity-20"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={isGenerating}
              />
              <div className="absolute right-4 bottom-4 flex gap-3">
                {pages.length > 0 && (
                  <button 
                    onClick={() => handleGenerate(true)}
                    disabled={isGenerating}
                    className="px-6 py-3 bg-white/10 hover:bg-white/20 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                  >
                    Lanjutkan <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <button 
                  onClick={() => handleGenerate(false)}
                  disabled={isGenerating || !prompt.trim()}
                  className={cn(
                    "px-8 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center gap-2",
                    isGenerating || !prompt.trim() 
                      ? "bg-white/5 text-white/10 cursor-not-allowed" 
                      : "bg-white text-black hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(255,255,255,0.2)]"
                  )}
                >
                  {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  {pages.length === 0 ? "Mulai Produksi" : "Adegan Baru"}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between px-4">
              <div className="flex items-center gap-4 opacity-20">
                <span className="text-[9px] font-black uppercase tracking-widest">Genre: {selectedGenre}</span>
                <div className="w-1 h-1 bg-white rounded-full" />
                <span className="text-[9px] font-black uppercase tracking-widest">Manga Engine v3.1</span>
              </div>
              <p className="text-[9px] opacity-20 uppercase tracking-[0.3em] font-black italic">
                Studio Komik Profesional // Siap Publikasi
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
