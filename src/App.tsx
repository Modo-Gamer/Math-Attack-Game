/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, VolumeX, Settings, Play, Users, Trophy, ChevronLeft, Globe, Zap, RotateCcw } from 'lucide-react';
import { Scene, GameSettings, Character, Difficulty, Enemy, Projectile, AchievementState } from './types';
import { CHARACTERS, ACHIEVEMENTS } from './constants';
import { TRANSLATIONS } from './translations';
import { generateProblem } from './services/mathService';
import { recognizeHandwriting } from './services/geminiService';

// --- Audio Service Mock (to be expanded) ---
class AudioService {
  private static instance: AudioService;
  private bgm: HTMLAudioElement | null = null;
  private volume: number = 0.5;
  private muted: boolean = false;

  static getInstance() {
    if (!AudioService.instance) AudioService.instance = new AudioService();
    return AudioService.instance;
  }

  init() {
    // No-op for now, HTML5 Audio doesn't strictly need AudioContext for simple playback
  }

  playBGM(src: string, fadeTime: number = 1000) {
    if (!src) return;
    const absoluteSrc = new URL(src, window.location.origin).href;
    
    if (this.bgm && this.bgm.src === absoluteSrc && !this.bgm.paused) {
      return;
    }

    if (this.bgm) {
      const oldBgm = this.bgm;
      this.fadeOut(oldBgm, fadeTime);
    }

    const newBgm = new Audio(src);
    newBgm.loop = true;
    newBgm.volume = 0;
    newBgm.muted = this.muted;
    this.bgm = newBgm;

    newBgm.play()
      .then(() => this.fadeIn(newBgm, fadeTime))
      .catch(e => console.warn("BGM Play failed:", e));
  }

  stopBGM(fadeTime: number = 1000) {
    if (this.bgm) {
      this.fadeOut(this.bgm, fadeTime);
      this.bgm = null;
    }
  }

  private fadeIn(audio: HTMLAudioElement, duration: number) {
    const start = performance.now();
    const targetVolume = this.volume;
    
    const animate = (time: number) => {
      if (this.bgm !== audio) return;
      const progress = Math.max(0, Math.min((time - start) / duration, 1));
      audio.volume = Math.max(0, Math.min(progress * targetVolume, 1));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }

  private fadeOut(audio: HTMLAudioElement, duration: number) {
    const start = performance.now();
    const initialVolume = audio.volume;
    
    const animate = (time: number) => {
      const progress = Math.max(0, Math.min((time - start) / duration, 1));
      audio.volume = Math.max(0, Math.min(initialVolume * (1 - progress), 1));
      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        audio.pause();
        audio.src = "";
      }
    };
    requestAnimationFrame(animate);
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(v, 1));
    if (this.bgm) this.bgm.volume = this.volume;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.bgm) this.bgm.muted = muted;
  }
}

export default function App() {
  const [scene, setScene] = useState<Scene>('splash');
  const [settings, setSettings] = useState<GameSettings>({
    language: 'pt',
    volume: 0.5,
    isMuted: false,
    difficulty: 'easy',
    graphics: 'normal'
  });
  const [selectedChar, setSelectedChar] = useState<Character>(CHARACTERS[0]);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [score, setScore] = useState(0);
  const [achievements, setAchievements] = useState<AchievementState>(() => {
    const saved = localStorage.getItem('math_attack_achievements');
    return saved ? JSON.parse(saved) : { unlockedIds: [], progress: {} };
  });
  const [notification, setNotification] = useState<string | null>(null);

  const audio = AudioService.getInstance();

  useEffect(() => {
    localStorage.setItem('math_attack_achievements', JSON.stringify(achievements));
  }, [achievements]);

  const updateAchievementProgress = (id: string, amount: number = 1, isAbsolute: boolean = false) => {
    setAchievements(prev => {
      const currentProgress = prev.progress[id] || 0;
      const newProgress = isAbsolute ? amount : currentProgress + amount;
      const achievement = ACHIEVEMENTS.find(a => a.id === id);
      
      if (!achievement) return prev;
      
      const wasUnlocked = prev.unlockedIds.includes(id);
      const isNowUnlocked = newProgress >= achievement.target;
      
      let newUnlockedIds = [...prev.unlockedIds];
      if (isNowUnlocked && !wasUnlocked) {
        newUnlockedIds.push(id);
        const t = TRANSLATIONS[settings.language];
        const achKey = `ach${id.charAt(0).toUpperCase() + id.slice(1)}`;
        const achData = (t as any)[achKey] || { name: achievement.name };
        setNotification(achData.name);
        setTimeout(() => setNotification(null), 4000);
        
        // Check for meta-achievements
        const totalUnlocked = newUnlockedIds.length;
        if (totalUnlocked >= 5 && !newUnlockedIds.includes('conquista')) {
          // This will be handled in the next state update or we can recurse
          // For simplicity, let's just trigger it separately if needed
        }
      }

      return {
        unlockedIds: newUnlockedIds,
        progress: { ...prev.progress, [id]: newProgress }
      };
    });
  };

  // Meta-achievements check
  useEffect(() => {
    const unlockedCount = achievements.unlockedIds.length;
    if (unlockedCount >= 5 && !achievements.unlockedIds.includes('conquista')) {
      updateAchievementProgress('conquista', 5, true);
    }
    if (unlockedCount >= 9 && !achievements.unlockedIds.includes('colecionador')) {
      updateAchievementProgress('colecionador', 9, true);
    }
  }, [achievements.unlockedIds]);

  // Settings-based achievements
  useEffect(() => {
    if (settings.graphics === 'arcade' && !achievements.unlockedIds.includes('future')) {
      updateAchievementProgress('future', 1, true);
    }
    if (settings.difficulty === 'extreme' && settings.graphics === 'arcade' && settings.language === 'jp' && !achievements.unlockedIds.includes('yamauchi')) {
      updateAchievementProgress('yamauchi', 1, true);
    }
  }, [settings]);

  const resetAchievements = () => {
    setAchievements({
      unlockedIds: [],
      progress: {}
    });
  };

  // Rambo unlock achievement
  useEffect(() => {
    if (selectedChar.id === 'rambo' && !achievements.unlockedIds.includes('camera')) {
      updateAchievementProgress('camera', 1, true);
    }
  }, [selectedChar]);

  useEffect(() => {
    if (scene === 'splash') {
      if (hasInteracted) {
        audio.playBGM('https://media.vocaroo.com/mp3/14VJEYidujfL', 1000);
      }
      const timer = setTimeout(() => setScene('menu'), 6000);
      return () => clearTimeout(timer);
    }
  }, [scene, hasInteracted]);

  useEffect(() => {
    if (!hasInteracted) return;

    if (scene === 'menu' || scene === 'selection' || scene === 'settings' || scene === 'achievements') {
      if (selectedChar.bgm) {
        if (selectedChar.id === 'maria') {
          const isWintergatanUnlocked = achievements.unlockedIds.includes('wintergatan');
          if (isWintergatanUnlocked) {
            audio.playBGM(selectedChar.bgm, 1500);
          } else {
            audio.stopBGM(1500);
          }
        } else {
          audio.playBGM(selectedChar.bgm, 1500);
        }
      } else {
        audio.stopBGM(1500);
      }
    } else if (scene === 'game') {
      if (settings.difficulty === 'extreme') {
        const ramboBgm = CHARACTERS.find(c => c.id === 'rambo')?.bgm;
        if (ramboBgm) {
          audio.playBGM(ramboBgm, 1000);
        } else {
          audio.stopBGM(1000);
        }
      } else {
        // Easy mode: Play character BGM
        if (selectedChar.bgm) {
          if (selectedChar.id === 'maria') {
            const isWintergatanUnlocked = achievements.unlockedIds.includes('wintergatan');
            if (isWintergatanUnlocked) {
              audio.playBGM(selectedChar.bgm, 1000);
            } else {
              audio.stopBGM(1000);
            }
          } else {
            audio.playBGM(selectedChar.bgm, 1000);
          }
        } else {
          audio.stopBGM(1000);
        }
      }
    }
  }, [scene, selectedChar, hasInteracted, settings.difficulty, achievements.unlockedIds]);

  const handleFirstInteraction = () => {
    if (!hasInteracted) {
      audio.init();
      setHasInteracted(true);
      // Play splash music immediately if still in splash
      if (scene === 'splash') {
        audio.playBGM('https://media.vocaroo.com/mp3/14VJEYidujfL', 500);
      }
    }
  };

  useEffect(() => {
    audio.setVolume(settings.volume);
    audio.setMuted(settings.isMuted);
  }, [settings.volume, settings.isMuted]);

  const t = TRANSLATIONS[settings.language];

  return (
    <div 
      className={`relative w-full h-screen bg-gradient-to-br ${selectedChar.gradient} overflow-hidden ${settings.graphics === 'arcade' ? 'arcade-mode' : ''}`}
      onClick={handleFirstInteraction}
      onTouchStart={handleFirstInteraction}
    >
      <AnimatePresence mode="wait">
        {scene === 'splash' && <SplashScreen t={t} hasInteracted={hasInteracted} />}
        {scene === 'menu' && (
          <MainMenu 
            onNavigate={setScene} 
            selectedChar={selectedChar}
            t={t}
          />
        )}
        {scene === 'selection' && (
          <CharacterSelection 
            onBack={() => setScene('menu')} 
            onSelect={(c) => {
              setSelectedChar(c);
              setScene('menu');
            }}
            selectedId={selectedChar.id}
            t={t}
            settings={settings}
          />
        )}
        {scene === 'settings' && (
          <SettingsMenu 
            settings={settings}
            onUpdate={setSettings}
            onBack={() => setScene('menu')} 
            onResetAchievements={resetAchievements}
            t={t}
          />
        )}
        {scene === 'achievements' && (
          <AchievementsMenu 
            achievements={achievements}
            onBack={() => setScene('menu')}
            t={t}
          />
        )}
        {scene === 'game' && (
          <GameView 
            difficulty={settings.difficulty} 
            character={selectedChar} 
            onGameOver={(finalScore) => {
              setScore(finalScore);
              setScene('gameover');
              if (selectedChar.id === 'maria') {
                updateAchievementProgress('wintergatan', finalScore, true);
              }
              if (finalScore >= 999999) {
                updateAchievementProgress('adm', 999999, true);
              }
            }} 
            t={t}
            onAchievementProgress={updateAchievementProgress}
          />
        )}
        {scene === 'gameover' && (
          <GameOver 
            score={score} 
            difficulty={settings.difficulty} 
            onRestart={() => setScene('menu')}
            t={t}
          />
        )}
      </AnimatePresence>
      <AchievementNotification name={notification} />
    </div>
  );
}

// --- Components ---

function SplashScreen({ t, hasInteracted }: { t: any, hasInteracted: boolean }) {
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.5 }}
      className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-indigo-950"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.5, duration: 1 }}
        className="text-center"
      >
        <h2 className="font-display text-4xl italic mb-4 text-white/80">{t.developedBy}</h2>
        <h1 className="font-display text-7xl font-bold tracking-tighter text-white">LUCAS H.S</h1>
        <p className="mt-8 text-white/40 font-mono tracking-widest uppercase text-sm">2026 — {t.rights}</p>
      </motion.div>

      {!hasInteracted && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2 }}
          className="absolute bottom-12 text-white/20 font-mono text-[10px] uppercase tracking-[0.3em] animate-pulse"
        >
          Clique para ativar os efeitos especiais
        </motion.div>
      )}
    </motion.div>
  );
}

function MainMenu({ onNavigate, selectedChar, t }: { onNavigate: (s: Scene) => void, selectedChar: Character, t: any }) {
  const charData = (t as any)[`char${selectedChar.id.charAt(0).toUpperCase() + selectedChar.id.slice(1)}`] || { name: selectedChar.name, ability: selectedChar.ability };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 flex items-center justify-between px-24 bg-transparent"
    >
      {/* Left: Selected Character */}
      <div className="w-1/2 flex flex-col items-center justify-center">
        <motion.div
          layoutId="char-preview"
          className={`w-80 h-80 rounded-full ${selectedChar.color} shadow-[0_0_50px_rgba(255,255,255,0.1)] flex items-center justify-center relative`}
          animate={{ y: [0, -20, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="absolute -bottom-12 text-center">
            <h2 className="text-4xl font-bold tracking-tight">{charData.name}</h2>
            <p className="text-white/60 font-mono text-sm uppercase tracking-widest mt-1">{charData.ability}</p>
          </div>
        </motion.div>
      </div>

      {/* Right: Menu Buttons */}
      <div className="w-1/2 flex flex-col items-end gap-6">
        <h1 className="font-gamer text-4xl text-right leading-relaxed mb-12 text-white drop-shadow-[0_5px_15px_rgba(255,255,255,0.2)]">
          MATH ATTACK<br/><span className="text-indigo-500">GAME</span>
        </h1>
        
        <MenuButton icon={<Play size={24} />} label={t.play} onClick={() => onNavigate('game')} primary />
        <MenuButton icon={<Users size={24} />} label={t.characters} onClick={() => onNavigate('selection')} />
        <MenuButton icon={<Trophy size={24} />} label={t.achievements} onClick={() => onNavigate('achievements')} />
        <MenuButton icon={<Settings size={24} />} label={t.settings} onClick={() => onNavigate('settings')} />
      </div>
    </motion.div>
  );
}

function MenuButton({ icon, label, onClick, primary = false }: { icon: React.ReactNode, label: string, onClick: () => void, primary?: boolean }) {
  return (
    <motion.button
      whileHover={{ x: -10, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`flex items-center justify-end gap-4 p-6 rounded-2xl transition-all cursor-pointer group min-w-[320px] ${
        primary ? 'bg-white text-black' : 'bg-white/5 hover:bg-white/10 text-white border border-white/10'
      }`}
    >
      <span className="text-2xl font-black tracking-tighter whitespace-nowrap">{label}</span>
      <div className={`p-2 rounded-lg shrink-0 ${primary ? 'bg-black/10' : 'bg-white/10 group-hover:bg-white/20'}`}>
        {icon}
      </div>
    </motion.button>
  );
}

function AchievementsMenu({ achievements, onBack, t }: { achievements: AchievementState, onBack: () => void, t: any }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="absolute inset-0 bg-black/40 backdrop-blur-md p-12 flex flex-col overflow-y-auto"
    >
      <div className="flex items-center gap-4 mb-12">
        <button onClick={onBack} className="p-4 hover:bg-white/10 rounded-full transition-all cursor-pointer z-50">
          <ChevronLeft size={32} />
        </button>
        <h1 className="text-5xl font-black tracking-tighter italic">{t.achievements}</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {ACHIEVEMENTS.map((ach) => {
          const isUnlocked = achievements.unlockedIds.includes(ach.id);
          const progress = achievements.progress[ach.id] || 0;
          const percent = Math.min(100, (progress / ach.target) * 100);
          const achKey = `ach${ach.id.charAt(0).toUpperCase() + ach.id.slice(1)}`;
          const achData = (t as any)[achKey] || { name: ach.name, desc: ach.description };

          return (
            <div 
              key={ach.id}
              className={`p-6 rounded-3xl border-2 transition-all ${
                isUnlocked ? 'bg-white/10 border-white' : 'bg-white/5 border-white/5 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <Trophy size={24} className={isUnlocked ? 'text-yellow-400' : 'text-white/20'} />
                <span className="font-mono text-[10px] text-white/40 uppercase tracking-widest">
                  {t.achievementsProgress}: {progress}/{ach.target}
                </span>
              </div>
              
      <h3 className="text-xl font-bold mb-2">
        {achData.name}
      </h3>
      <p className="text-sm text-white/40 mb-6 h-12 overflow-hidden">
        {ach.isHidden && !isUnlocked ? '???' : achData.desc}
      </p>

              <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${percent}%` }}
                  className={`h-full ${isUnlocked ? 'bg-yellow-400' : 'bg-white/20'}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

function AchievementNotification({ name }: { name: string | null }) {
  return (
    <AnimatePresence>
      {name && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 20, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          className="fixed top-0 left-1/2 -translate-x-1/2 z-[9999] bg-white text-black px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 border-2 border-yellow-400"
        >
          <div className="bg-yellow-400 p-2 rounded-lg">
            <Trophy size={20} />
          </div>
          <div>
            <p className="text-[10px] font-mono uppercase tracking-widest opacity-50">Conquista Desbloqueada!</p>
            <p className="font-bold text-lg">{name}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CharacterSelection({ onBack, onSelect, selectedId, t, settings }: { onBack: () => void, onSelect: (c: Character) => void, selectedId: string, t: any, settings: GameSettings }) {
  const showRambo = settings.graphics === 'arcade' && settings.difficulty === 'extreme';

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="absolute inset-0 bg-black/20 backdrop-blur-sm p-12 flex flex-col overflow-y-auto"
    >
      <div className="flex items-center gap-4 mb-12">
        <button onClick={onBack} className="p-4 hover:bg-white/10 rounded-full transition-all cursor-pointer z-50">
          <ChevronLeft size={32} />
        </button>
        <h1 className="text-5xl font-black tracking-tighter italic">{t.characters.split(' ')[0]} <span className="text-white/40">{t.characters.split(' ')[1] || ''}</span></h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {CHARACTERS.filter(c => !c.isEasterEgg || showRambo).map((char) => {
          const charData = (t as any)[`char${char.id.charAt(0).toUpperCase() + char.id.slice(1)}`] || { name: char.name, ability: char.ability, desc: char.description };
          return (
            <motion.div
              key={char.id}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onSelect(char)}
              className={`relative overflow-hidden rounded-3xl p-8 flex flex-col sm:flex-row gap-8 cursor-pointer transition-all border-2 ${
                selectedId === char.id ? 'border-white bg-white/10' : 'border-white/5 bg-white/5 hover:bg-white/10'
              }`}
            >
              <div className={`w-32 h-32 sm:w-48 sm:h-48 rounded-2xl shrink-0 ${char.color} shadow-lg`} />
              <div className="flex flex-col justify-center">
                <h2 className="text-3xl sm:text-4xl font-bold mb-2">{charData.name}</h2>
                <div className="flex items-center gap-2 text-white/60 mb-4">
                  <Zap size={18} className="text-yellow-400" />
                  <span className="font-mono text-sm uppercase tracking-widest">{charData.ability}</span>
                </div>
                <p className="text-white/40 leading-relaxed text-sm sm:text-base">{charData.desc}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

function SettingsMenu({ settings, onUpdate, onBack, onResetAchievements, t }: { settings: GameSettings, onUpdate: (s: GameSettings) => void, onBack: () => void, onResetAchievements: () => void, t: any }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="absolute inset-0 bg-black/40 backdrop-blur-md p-12 flex flex-col items-center overflow-y-auto"
    >
      <div className="w-full max-w-6xl">
        <div className="flex items-center gap-4 mb-12">
          <button onClick={onBack} className="p-4 hover:bg-white/10 rounded-full transition-all cursor-pointer z-50">
            <ChevronLeft size={32} />
          </button>
          <h1 className="text-5xl font-black tracking-tighter italic">{t.settings}</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
          <div className="space-y-12">
            {/* Language */}
            <section>
              <label className="flex items-center gap-2 text-white/40 font-mono text-xs uppercase tracking-widest mb-4">
                <Globe size={18} /> {t.language}
              </label>
              <div className="flex flex-wrap gap-4">
                {(['pt', 'en', 'jp'] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => onUpdate({ ...settings, language: lang })}
                    className={`px-8 py-4 rounded-2xl font-bold transition-all cursor-pointer text-lg ${
                      settings.language === lang ? 'bg-white text-black' : 'bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    {lang === 'pt' ? '🇧🇷 PT' : lang === 'en' ? '🇺🇸 EN' : '🇯🇵 JP'}
                  </button>
                ))}
              </div>
            </section>

            {/* Audio */}
            <section>
              <label className="flex items-center gap-2 text-white/40 font-mono text-xs uppercase tracking-widest mb-4">
                <Volume2 size={18} /> {t.audio}
              </label>
              <div className="flex items-center gap-8 bg-white/5 p-6 rounded-3xl">
                <button 
                  onClick={() => onUpdate({ ...settings, isMuted: !settings.isMuted })}
                  className="p-4 bg-white/10 hover:bg-white/20 rounded-2xl transition-all cursor-pointer"
                >
                  {settings.isMuted ? <VolumeX size={28} /> : <Volume2 size={28} />}
                </button>
                <input 
                  type="range" 
                  min="0" 
                  max="1" 
                  step="0.1" 
                  value={settings.volume}
                  onChange={(e) => onUpdate({ ...settings, volume: parseFloat(e.target.value) })}
                  className="flex-1 accent-white h-2 bg-white/10 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </section>
          </div>

          <div className="space-y-12">
            {/* Graphics */}
            <section>
              <label className="flex items-center gap-2 text-white/40 font-mono text-xs uppercase tracking-widest mb-4">
                <Trophy size={18} /> {t.graphics}
              </label>
              <div className="flex gap-4">
                {(['normal', 'arcade'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => onUpdate({ ...settings, graphics: mode })}
                    className={`flex-1 py-5 rounded-2xl font-bold transition-all cursor-pointer text-lg ${
                      settings.graphics === mode ? 'bg-white text-black' : 'bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    {mode === 'normal' ? t.graphicsNormal : t.graphicsArcade}
                  </button>
                ))}
              </div>
            </section>

            {/* Difficulty */}
            <section>
              <label className="flex items-center gap-2 text-white/40 font-mono text-xs uppercase tracking-widest mb-4">
                <Zap size={18} /> {t.difficulty}
              </label>
              <div className="flex gap-4">
                {(['easy', 'extreme'] as const).map((diff) => (
                  <button
                    key={diff}
                    onClick={() => onUpdate({ ...settings, difficulty: diff })}
                    className={`flex-1 p-6 rounded-3xl border-2 transition-all cursor-pointer ${
                      settings.difficulty === diff 
                        ? 'border-white bg-white/10' 
                        : 'border-white/5 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <h3 className={`text-xl font-black italic ${diff === 'extreme' ? 'text-red-500' : 'text-emerald-500'}`}>
                      {diff.toUpperCase()}
                    </h3>
                    <p className="text-white/40 text-sm mt-1">
                      {diff === 'easy' ? t.easyDesc : t.extremeDesc}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* Reset Achievements Button - Full Width */}
        <div className="mb-12">
          <button
            onClick={onResetAchievements}
            className="w-full p-6 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-3xl transition-all cursor-pointer flex items-center justify-center border-2 border-red-500/20 gap-3 group"
          >
            <RotateCcw size={24} className="group-hover:rotate-[-180deg] transition-transform duration-500" />
            <span className="font-bold uppercase tracking-widest text-sm">Reset Achievements</span>
          </button>
        </div>

        {/* Credits */}
        <section className="pt-12 border-t border-white/10">
          <div className="p-12 bg-white/5 rounded-[3rem] text-center">
            <p className="text-white/40 font-mono text-xs uppercase tracking-widest mb-4">{t.developedBy}</p>
            <h3 className="text-5xl font-black italic mb-12">LUCAS H.S</h3>
            
            <div className="pt-12 border-t border-white/5">
              <p className="text-white/40 font-mono text-xs uppercase tracking-widest mb-6">{t.additionalCredits}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from(new Set(CHARACTERS.filter(c => c.bgmAuthor).map(c => c.bgmAuthor))).map((author, i) => (
                  <p key={i} className="text-xs text-white/30 leading-tight">
                    {author}
                  </p>
                ))}
              </div>
            </div>

            <p className="text-white/20 text-xs mt-12 leading-relaxed">
              Ano: 2026 — {t.rights}
            </p>
          </div>
        </section>
      </div>
    </motion.div>
  );
}


function GameView({ difficulty, character, onGameOver, t, onAchievementProgress }: { difficulty: Difficulty, character: Character, onGameOver: (s: number) => void, t: any, onAchievementProgress: (id: string, amt?: number) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(character.id === 'matheus' ? 4 : 3);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [keyboardInput, setKeyboardInput] = useState('');
  
  // Abilities State for UI
  const [abilityState, setAbilityState] = useState({
    active: false,
    cooldown: 0,
    duration: 0,
    ready: true,
    secondary: { active: false, cooldown: 0, duration: 0, ready: true } // For Rambo
  });

  const gameStateRef = useRef({
    enemies: [] as Enemy[],
    projectiles: [] as Projectile[],
    score: 0,
    lives: character.id === 'matheus' ? 4 : 3,
    lastSpawnTime: 0,
    isGameOver: false,
    drawingTimeout: null as any,
    playerPos: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    abilities: {
      active: false,
      cooldown: 0,
      duration: 0,
      secondary: { active: false, cooldown: 0, duration: 0 }
    }
  });

  // Player Movement (Salvador)
  useEffect(() => {
    if (character.id !== 'salvador') return;
    
    const handleMouseMove = (e: MouseEvent) => {
      if (!gameStateRef.current.abilities.active) return;
      gameStateRef.current.playerPos = { x: e.clientX, y: e.clientY };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!gameStateRef.current.abilities.active) return;
      gameStateRef.current.playerPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [character.id]);

  // Keyboard Support & Abilities
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current.isGameOver) return;

      const key = e.key.toUpperCase();
      if (key >= '0' && key <= '9') {
        setKeyboardInput(prev => prev + e.key);
      } else if (key === 'BACKSPACE') {
        setKeyboardInput(prev => prev.slice(0, -1));
      } else if (key === 'ENTER') {
        validateAnswer(keyboardInput);
        setKeyboardInput('');
      } else {
        // Ability Activation
        const abs = gameStateRef.current.abilities;
        if (character.id === 'rambo') {
          if (key === 'F' && abs.secondary.cooldown <= 0) {
            abs.secondary.active = true;
            abs.secondary.duration = 15 * 60;
            abs.secondary.cooldown = 30 * 60;
          } else if (key === 'C' && abs.cooldown <= 0) {
            abs.active = true;
            abs.duration = 10 * 60;
            abs.cooldown = 45 * 60;
          }
        } else if (key === 'F' && abs.cooldown <= 0) {
          abs.active = true;
          switch (character.id) {
            case 'ph': 
              abs.duration = 10 * 60; 
              abs.cooldown = 20 * 60; 
              break;
            case 'matheus': 
              abs.duration = 30 * 60; 
              abs.cooldown = 25 * 60; 
              break;
            case 'salvador': 
              abs.duration = 15 * 60; 
              abs.cooldown = 30 * 60; 
              break;
            case 'maria': 
              abs.duration = 20 * 60; 
              abs.cooldown = 30 * 60; 
              break;
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keyboardInput, character.id]);

  const triggerAbility = () => {
    const abs = gameStateRef.current.abilities;
    if (abs.cooldown <= 0) {
      abs.active = true;
      switch (character.id) {
        case 'ph': abs.duration = 10 * 60; abs.cooldown = 20 * 60; break;
        case 'matheus': abs.duration = 30 * 60; abs.cooldown = 25 * 60; break;
        case 'salvador': abs.duration = 15 * 60; abs.cooldown = 30 * 60; break;
        case 'maria': 
          abs.duration = 20 * 60; 
          abs.cooldown = 30 * 60; 
          break;
        case 'rambo': 
          abs.active = true; abs.duration = 10 * 60; abs.cooldown = 45 * 60; 
          break;
      }
    }
  };

  const triggerSecondaryAbility = () => {
    const abs = gameStateRef.current.abilities;
    if (character.id === 'rambo' && abs.secondary.cooldown <= 0) {
      abs.secondary.active = true;
      abs.secondary.duration = 15 * 60;
      abs.secondary.cooldown = 30 * 60;
    }
  };

  const validateAnswer = (answer: string) => {
    if (!answer) return;
    
    let hit = false;
    gameStateRef.current.enemies.forEach(enemy => {
      const correctAnswer = (enemy as any)._answers[enemy.currentProblemIndex];
      if (answer === correctAnswer) {
        hit = true;
        enemy.currentProblemIndex++;
        
        // Achievement tracking
        const isSpecialActive = gameStateRef.current.abilities.active;
        if (!isSpecialActive) {
          onAchievementProgress('novato');
          if (difficulty === 'extreme') onAchievementProgress('hardcore');
          if (difficulty === 'easy') onAchievementProgress('prodigo');
        }
        if (isSpecialActive && character.id === 'ph') {
          onAchievementProgress('olho');
        }
        if (difficulty === 'extreme') {
          onAchievementProgress('orgulho');
        }

        if (enemy.currentProblemIndex >= enemy.problems.length) {
          const multiplier = character.id === 'salvador' ? 2 : 1;
          gameStateRef.current.score += (enemy.type === 'tank' ? 50 : enemy.type === 'fast' ? 30 : 10) * multiplier;
          setScore(gameStateRef.current.score);
          gameStateRef.current.enemies = gameStateRef.current.enemies.filter(e => e.id !== enemy.id);
        }
      }
    });

    if (!hit) {
      gameStateRef.current.enemies.forEach(enemy => {
        enemy.isKnockback = true;
        enemy.knockbackTimer = 20;
      });
    }
  };

  // Game Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resize);
    resize();

    let animationFrameId: number;
    
    const update = (time: number) => {
      if (gameStateRef.current.isGameOver) return;

      const { width, height } = canvas;
      const abs = gameStateRef.current.abilities;
      
      // Update Player Position (Reset if not Salvador or not active)
      if (character.id !== 'salvador' || !abs.active) {
        gameStateRef.current.playerPos = { x: width / 2, y: height / 2 };
      }
      
      const centerX = gameStateRef.current.playerPos.x;
      const centerY = gameStateRef.current.playerPos.y;

      // Update Abilities
      if (abs.duration > 0) {
        abs.duration--;
        if (abs.duration <= 0) abs.active = false;
        
        // Rambo Stealth is now the main ability (C)
        // Others use main ability (F)
      }
      if (abs.cooldown > 0) abs.cooldown--;

      if (character.id === 'rambo') {
        if (abs.secondary.duration > 0) {
          abs.secondary.duration--;
          if (abs.secondary.duration <= 0) abs.secondary.active = false;
          // Shoot logic
          if (abs.secondary.duration % 10 === 0) {
            const target = gameStateRef.current.enemies[0];
            if (target) {
              const dx = target.x - centerX;
              const dy = target.y - centerY;
              const dist = Math.sqrt(dx * dx + dy * dy);
              gameStateRef.current.projectiles.push({
                id: Math.random().toString(),
                x: centerX,
                y: centerY,
                vx: (dx / dist) * 10,
                vy: (dy / dist) * 10
              });
            }
          }
        }
        if (abs.secondary.cooldown > 0) abs.secondary.cooldown--;
      }

      setAbilityState({
        active: abs.active,
        cooldown: abs.cooldown,
        duration: abs.duration,
        ready: abs.cooldown <= 0,
        secondary: {
          active: abs.secondary.active,
          cooldown: abs.secondary.cooldown,
          duration: abs.secondary.duration,
          ready: abs.secondary.cooldown <= 0
        }
      });

      // Spawn logic
      const spawnInterval = difficulty === 'easy' ? 5000 : 2000;
      if (time - gameStateRef.current.lastSpawnTime > spawnInterval) {
        spawnEnemy(width, height);
        gameStateRef.current.lastSpawnTime = time;
      }

      // Update Projectiles
      gameStateRef.current.projectiles = gameStateRef.current.projectiles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        
        let hit = false;
        gameStateRef.current.enemies.forEach(enemy => {
          const dist = Math.sqrt((p.x - enemy.x)**2 + (p.y - enemy.y)**2);
          if (dist < 30) {
            hit = true;
            enemy.currentProblemIndex++;
            
            // Achievement tracking for projectiles (Rambo special)
            if (difficulty === 'extreme') {
              onAchievementProgress('orgulho');
            }

            if (enemy.currentProblemIndex >= enemy.problems.length) {
              gameStateRef.current.score += (enemy.type === 'tank' ? 50 : enemy.type === 'fast' ? 30 : 10);
              setScore(gameStateRef.current.score);
              gameStateRef.current.enemies = gameStateRef.current.enemies.filter(e => e.id !== enemy.id);
            }
          }
        });

        return !hit && p.x > 0 && p.x < width && p.y > 0 && p.y < height;
      });

      // Update enemies
      const enemiesToRemove = new Set<string>();
      
      gameStateRef.current.enemies.forEach(enemy => {
        if (enemy.isFadingIn) {
          enemy.alpha += 0.01;
          if (enemy.alpha >= 1) {
            enemy.alpha = 1;
            enemy.isFadingIn = false;
          }
        }

        // Stop Motion (Matheus)
        if (character.id === 'matheus' && abs.active) {
          if (Math.floor(time / 1000) % 2 !== 0) {
            return;
          }
        }

        if (enemy.isAlly) {
          // Ally logic: find nearest enemy
          const otherEnemies = gameStateRef.current.enemies.filter(e => !e.isAlly && !enemiesToRemove.has(e.id));
          if (otherEnemies.length > 0) {
            let nearest = otherEnemies[0];
            let minDist = Infinity;
            otherEnemies.forEach(e => {
              const d = Math.sqrt((e.x - enemy.x)**2 + (e.y - enemy.y)**2);
              if (d < minDist) {
                minDist = d;
                nearest = e;
              }
            });
            const dx = nearest.x - enemy.x;
            const dy = nearest.y - enemy.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            // Move faster towards target
            enemy.x += (dx / dist) * enemy.speed * 2.5;
            enemy.y += (dy / dist) * enemy.speed * 2.5;

            if (dist < 40) {
              // Destroy target and self
              gameStateRef.current.score += 20;
              setScore(gameStateRef.current.score);
              enemiesToRemove.add(nearest.id);
              enemiesToRemove.add(enemy.id);
            }
          } else {
            // No enemies, move away from center
            const dx = enemy.x - width / 2;
            const dy = enemy.y - height / 2;
            const dist = Math.sqrt(dx * dx + dy * dy);
            enemy.x += (dx / dist) * enemy.speed;
            enemy.y += (dy / dist) * enemy.speed;
          }

          // If ability ends, allies become projectiles
          if (!abs.active) {
            const dx = width / 2 - enemy.x;
            const dy = height / 2 - enemy.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            gameStateRef.current.projectiles.push({
              id: Math.random().toString(),
              x: enemy.x,
              y: enemy.y,
              vx: -(dx / dist) * 15,
              vy: -(dy / dist) * 15
            });
            enemiesToRemove.add(enemy.id);
          }
          return;
        }

        if (enemy.isKnockback) {
          enemy.x += enemy.knockbackDir.x * 5;
          enemy.y += enemy.knockbackDir.y * 5;
          enemy.knockbackTimer--;
          if (enemy.knockbackTimer <= 0) {
            enemy.isKnockback = false;
            enemy.speed *= 1.15;
          }
        } else {
          const dx = centerX - enemy.x;
          const dy = centerY - enemy.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < 50) {
            // Maria: Convert to ally
            if (character.id === 'maria' && abs.active) {
              enemy.isAlly = true;
              enemy.speed *= 1.5; // Allies are faster
              return;
            }

            const isStealth = character.id === 'rambo' && abs.active;
            if (!isStealth) {
              gameStateRef.current.lives--;
              setLives(gameStateRef.current.lives);
              if (gameStateRef.current.lives <= 0) {
                gameStateRef.current.isGameOver = true;
                onGameOver(gameStateRef.current.score);
              }
            }
            enemiesToRemove.add(enemy.id);
            return;
          }

          const speedMult = (character.id === 'salvador' && abs.active) ? 0.8 : 1;
          enemy.x += (dx / dist) * enemy.speed * speedMult;
          enemy.y += (dy / dist) * enemy.speed * speedMult;
        }
      });

      // Apply removals
      gameStateRef.current.enemies = gameStateRef.current.enemies.filter(e => !enemiesToRemove.has(e.id));

      // Draw
      ctx.clearRect(0, 0, width, height);
      
      // Draw Projectiles
      ctx.fillStyle = '#facc15';
      gameStateRef.current.projectiles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw Player
      const isStealth = character.id === 'rambo' && abs.active;
      ctx.globalAlpha = isStealth ? 0.5 : 1;
      ctx.fillStyle = character.color.replace('bg-', '');
      ctx.beginPath();
      ctx.arc(centerX, centerY, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Draw Enemies
      gameStateRef.current.enemies.forEach(enemy => {
        ctx.globalAlpha = enemy.alpha;
        if (enemy.isAlly) {
          ctx.fillStyle = '#10b981'; // Ally color
        } else {
          ctx.fillStyle = enemy.type === 'tank' ? '#ef4444' : enemy.type === 'fast' ? '#f59e0b' : '#3b82f6';
        }
        ctx.beginPath();
        ctx.roundRect(enemy.x - 25, enemy.y - 25, 50, 50, 10);
        ctx.fill();
        
        ctx.fillStyle = 'white';
        ctx.font = 'bold 16px Inter';
        ctx.textAlign = 'center';
        
        const problem = enemy.problems[enemy.currentProblemIndex];
        const answer = (enemy as any)._answers[enemy.currentProblemIndex];
        
        if (character.id === 'ph' && abs.active && !enemy.isAlly) {
          ctx.fillStyle = '#38bdf8'; // sky-400 hex
          ctx.fillText(`${problem} = ${answer}`, enemy.x, enemy.y - 40);
        } else {
          ctx.fillText(problem, enemy.x, enemy.y - 40);
        }

        if (enemy.type === 'tank') {
          const dots = enemy.problems.length;
          const remaining = dots - enemy.currentProblemIndex;
          for (let i = 0; i < dots; i++) {
            ctx.fillStyle = i < remaining ? '#ef4444' : '#450a0a';
            ctx.beginPath();
            ctx.arc(enemy.x - 15 + (i * 15), enemy.y + 35, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      });

      animationFrameId = requestAnimationFrame(update);
    };

    animationFrameId = requestAnimationFrame(update);
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [character.id, difficulty]);

  const spawnEnemy = (width: number, height: number) => {
    const id = Math.random().toString(36).substr(2, 9);
    const typeRoll = Math.random();
    let type: 'basic' | 'fast' | 'tank' = 'basic';
    if (typeRoll > 0.85) type = 'tank';
    else if (typeRoll > 0.7) type = 'fast';

    const directions = [
      { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 },
      { x: -1, y: -1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: 1, y: 1 }
    ];
    const isDiagonal = Math.random() > 0.8;
    const dir = isDiagonal 
      ? directions[Math.floor(Math.random() * 4) + 4] 
      : directions[Math.floor(Math.random() * 4)];

    const margin = 100;
    const startX = width / 2 + dir.x * (width / 2 - margin);
    const startY = height / 2 + dir.y * (height / 2 - margin);

    const problemCount = type === 'tank' ? (Math.random() > 0.5 ? 3 : 2) : 1;
    const problems = Array.from({ length: problemCount }, () => {
      const p = generateProblem(difficulty);
      return `${p.question} = ?|${p.answer}`;
    });

    // Slower speeds for Easy mode
    const baseSpeed = difficulty === 'easy' ? 0.6 : 1.5;
    const speed = type === 'fast' ? baseSpeed * 1.8 : type === 'tank' ? baseSpeed * 0.6 : baseSpeed;

    const newEnemy: Enemy = {
      id,
      type,
      problems: problems.map(p => p.split('|')[0]),
      currentProblemIndex: 0,
      x: startX,
      y: startY,
      targetX: width / 2,
      targetY: height / 2,
      speed,
      alpha: 0,
      spawnTime: performance.now(),
      isFadingIn: true,
      isKnockback: false,
      knockbackDir: { x: -dir.x, y: -dir.y },
      knockbackTimer: 0,
      _answers: problems.map(p => p.split('|')[1])
    };

    gameStateRef.current.enemies.push(newEnemy);
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (gameStateRef.current.drawingTimeout) {
      clearTimeout(gameStateRef.current.drawingTimeout);
      gameStateRef.current.drawingTimeout = null;
    }
    
    setIsDrawing(true);
    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    
    // Faster recognition: 500ms instead of 800ms
    gameStateRef.current.drawingTimeout = setTimeout(async () => {
      const canvas = drawingCanvasRef.current;
      if (!canvas) return;
      
      setIsProcessing(true);
      const dataUrl = canvas.toDataURL('image/png');
      
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);

      const recognizedText = await recognizeHandwriting(dataUrl);
      validateAnswer(recognizedText);
      setIsProcessing(false);
      gameStateRef.current.drawingTimeout = null;
    }, 500);
  };

  const charData = (t as any)[`char${character.id.charAt(0).toUpperCase() + character.id.slice(1)}`] || { name: character.name, ability: character.ability };

  return (
    <div className="absolute inset-0 bg-transparent">
      <canvas ref={canvasRef} className="absolute inset-0" />
      <canvas 
        ref={drawingCanvasRef} 
        width={window.innerWidth}
        height={window.innerHeight}
        className="absolute inset-0 z-10 cursor-crosshair"
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={endDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={endDrawing}
      />

      {/* UI Overlay */}
      <div className="absolute top-4 sm:top-8 left-4 sm:left-8 z-20 flex flex-col gap-2">
        <div className="flex items-center gap-4 bg-black/40 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-white/10">
          <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full ${character.color}`} />
          <div>
            <h3 className="font-bold text-lg sm:text-xl">{charData.name}</h3>
            <div className="flex gap-1 mt-1">
              {Array.from({ length: lives }).map((_, i) => (
                <div key={i} className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]" />
              ))}
            </div>
          </div>
        </div>
        <div className="bg-black/40 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-white/10">
          <p className="text-white/40 font-mono text-[10px] uppercase tracking-widest">{t.score}</p>
          <h2 className="text-2xl sm:text-3xl font-black italic">{score.toString().padStart(6, '0')}</h2>
        </div>
      </div>

      {/* Abilities UI */}
      <div className="absolute top-4 sm:top-8 right-4 sm:right-8 z-20 flex flex-col gap-2">
        <AbilityIndicator 
          label={`${character.id === 'rambo' ? 'FURTIVO (C)' : `${charData.ability.toUpperCase()} (F)`}`} 
          active={abilityState.active} 
          ready={abilityState.ready} 
          cooldown={abilityState.cooldown / (character.id === 'ph' ? 20 * 60 : character.id === 'matheus' ? 25 * 60 : 30 * 60)}
          onClick={triggerAbility}
          t={t}
        />
        {character.id === 'rambo' && (
          <AbilityIndicator 
            label="ARSENAL (F)" 
            active={abilityState.secondary.active} 
            ready={abilityState.secondary.ready} 
            cooldown={abilityState.secondary.cooldown / (30 * 60)}
            onClick={triggerSecondaryAbility}
            t={t}
          />
        )}
      </div>

      {/* Keyboard Input Display */}
      {keyboardInput && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 bg-white text-black px-8 py-4 rounded-2xl font-gamer text-2xl shadow-2xl border-4 border-black">
          {keyboardInput}
        </div>
      )}

      {isProcessing && (
        <div className="absolute bottom-8 right-8 z-20 flex items-center gap-3 bg-white text-black px-6 py-3 rounded-full font-bold animate-pulse">
          <Zap size={18} className="animate-bounce" />
          {t.processing}
        </div>
      )}

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 text-white/20 font-mono text-[10px] uppercase tracking-[0.3em] pointer-events-none text-center px-4">
        {t.drawInstruction}
      </div>
    </div>
  );
}

function AbilityIndicator({ label, active, ready, cooldown, onClick, t }: { label: string, active: boolean, ready: boolean, cooldown: number, onClick: () => void, t: any }) {
  return (
    <div 
      onClick={onClick}
      className={`p-3 rounded-xl border-2 transition-all cursor-pointer select-none ${active ? 'bg-indigo-500 border-white' : ready ? 'bg-black/40 border-white/20' : 'bg-black/60 border-white/5 opacity-50'}`}
    >
      <div className="flex justify-between items-center gap-4">
        <span className="font-mono text-[10px] font-bold">{label}</span>
        <span className="font-black text-[10px]">
          {active ? t.abilityActive : ready ? t.abilityReady : `${Math.ceil(cooldown * (label.includes('F') ? 30 : 45))}s`}
        </span>
      </div>
      {!ready && !active && (
        <div className="mt-2 h-1 bg-white/10 rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-white"
            initial={{ width: '100%' }}
            animate={{ width: '0%' }}
            transition={{ duration: cooldown * (label.includes('F') ? 30 : 45), ease: "linear" }}
          />
        </div>
      )}
    </div>
  );
}

function GameOver({ score, difficulty, onRestart, t }: { score: number, difficulty: Difficulty, onRestart: () => void, t: any }) {
  const [name, setName] = useState('');
  const [ranking, setRanking] = useState<any[]>([]);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetchRanking();
  }, [difficulty]);

  const fetchRanking = async () => {
    try {
      const res = await fetch(`/api/ranking?difficulty=${difficulty}`);
      const data = await res.json();
      setRanking(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await fetch('/api/ranking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, score, difficulty })
      });
      setSubmitted(true);
      fetchRanking();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-12"
    >
      <div className="w-full max-w-4xl grid grid-cols-2 gap-12">
        {/* Left: Score & Submit */}
        <div className="flex flex-col justify-center">
          <h1 className="text-6xl font-gamer mb-4 text-red-500 leading-tight">{t.gameOver}</h1>
          <p className="text-white/40 font-mono tracking-widest uppercase mb-8">Sua jornada termina aqui</p>
          
          <div className="mb-12">
            <p className="text-white/40 font-mono text-xs uppercase tracking-widest mb-1">{t.finalScore}</p>
            <h2 className="text-7xl font-black italic">{score.toString().padStart(6, '0')}</h2>
          </div>

          {!submitted ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-white/60">Entre para o ranking global:</p>
              <div className="flex gap-4">
                <input 
                  type="text" 
                  placeholder={t.enterName} 
                  value={name}
                  onChange={(e) => setName(e.target.value.toUpperCase())}
                  maxLength={10}
                  className="flex-1 bg-white/10 border border-white/20 rounded-xl px-6 py-4 font-bold focus:outline-none focus:border-white transition-all"
                />
                <button type="submit" className="btn-primary">{t.submit}</button>
              </div>
            </form>
          ) : (
            <div className="p-6 bg-emerald-500/20 border border-emerald-500/40 rounded-2xl text-emerald-500 font-bold text-center">
              PONTUAÇÃO ENVIADA COM SUCESSO!
            </div>
          )}

          <button onClick={onRestart} className="btn-secondary mt-8 w-full">{t.backToMenu}</button>
        </div>

        {/* Right: Ranking */}
        <div className="glass-panel p-8 flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-2xl font-bold italic flex items-center gap-2">
              <Trophy className="text-yellow-400" /> {t.ranking} {difficulty.toUpperCase()}
            </h3>
          </div>
          
          <div className="flex-1 space-y-2 overflow-y-auto pr-2">
            {ranking.map((entry, i) => (
              <div key={i} className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                <div className="flex items-center gap-4">
                  <span className={`w-8 h-8 flex items-center justify-center rounded-lg font-mono font-bold ${
                    i === 0 ? 'bg-yellow-400 text-black' : i === 1 ? 'bg-slate-300 text-black' : i === 2 ? 'bg-amber-600 text-white' : 'bg-white/10 text-white/40'
                  }`}>
                    {i + 1}
                  </span>
                  <span className="font-bold tracking-tight">{entry.name}</span>
                </div>
                <span className="font-mono font-bold text-white/80">{entry.score.toLocaleString()}</span>
              </div>
            ))}
            {ranking.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-white/20 italic">
                Nenhum recorde ainda...
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
