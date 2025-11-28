import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Shapes, Grid2X2, Pencil, Utensils, Home, Volume2 } from 'lucide-react';
import { PuzzleGame } from './components/PuzzleGame';
import { LEVELS, GAME_MENU } from './constants';
import { LiveManager } from './services/liveManager';
import { ttsService } from './services/tts';
import { GameState, GameMode, LevelConfig } from './types';

export default function App() {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  
  // Playlist state
  const [activeLevels, setActiveLevels] = useState<LevelConfig[]>([]);
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);

  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const liveManagerRef = useRef<LiveManager | null>(null);

  useEffect(() => {
    // Initialize LiveManager once
    liveManagerRef.current = new LiveManager({
      onConnect: () => {
        setIsLiveConnected(true);
        setError(null);
      },
      onDisconnect: () => {
        setIsLiveConnected(false);
      },
      onError: (err) => {
        setError(err.message);
        setIsLiveConnected(false);
      },
      onAudioData: (level) => {
        setAudioLevel(level);
      }
    });

    return () => {
      liveManagerRef.current?.disconnect();
    };
  }, []);

  // Effect to trigger TTS when level changes or game starts
  useEffect(() => {
    if (gameState === GameState.PLAYING && activeLevels.length > 0) {
      const level = activeLevels[currentLevelIdx];
      if (level && level.spokenInstruction) {
        // Small delay to ensure transition is done
        setTimeout(() => {
          ttsService.speak(level.spokenInstruction);
        }, 500);
      }
    }
  }, [gameState, currentLevelIdx, activeLevels]);

  const handleStartGame = async (mode: GameMode) => {
    // Filter levels for the selected mode
    const modeLevels = LEVELS.filter(l => l.mode === mode);
    
    if (modeLevels.length > 0) {
      setActiveLevels(modeLevels);
      setCurrentLevelIdx(0);
      setGameState(GameState.PLAYING);
      
      // Auto-connect to Live API on start
      if (liveManagerRef.current && !isLiveConnected) {
         await liveManagerRef.current.connect();
      }
    }
  };

  const handleLevelComplete = () => {
    if (currentLevelIdx < activeLevels.length - 1) {
      setCurrentLevelIdx(prev => prev + 1);
    } else {
      setGameState(GameState.WON);
      // Celebrate with TTS
      ttsService.speak("Hooray! You did it! You are amazing!");
    }
  };

  const handleCanvasReady = (canvas: HTMLCanvasElement) => {
    liveManagerRef.current?.setCanvas(canvas);
  };

  const toggleMic = () => {
    if (isLiveConnected) {
      liveManagerRef.current?.disconnect();
    } else {
      liveManagerRef.current?.connect();
    }
  };

  const replayInstruction = () => {
    const level = activeLevels[currentLevelIdx];
    if (level && level.spokenInstruction) {
      ttsService.speak(level.spokenInstruction);
    }
  };

  const returnToMenu = () => {
    setGameState(GameState.MENU);
  };

  const pulseScale = 1 + Math.min(audioLevel * 2, 0.5);

  // Helper to render icon
  const renderIcon = (iconName: string, size: number = 32) => {
    switch(iconName) {
      case 'Shapes': return <Shapes size={size} />;
      case 'Grid2X2': return <Grid2X2 size={size} />;
      case 'Pencil': return <Pencil size={size} />;
      case 'Utensils': return <Utensils size={size} />;
      default: return <Shapes size={size} />;
    }
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-sky-50 select-none font-fredoka">
      
      {/* Game Layer */}
      {gameState === GameState.PLAYING && activeLevels.length > 0 && (
        <PuzzleGame 
          levelConfig={activeLevels[currentLevelIdx]} 
          onLevelComplete={handleLevelComplete}
          onCanvasReady={handleCanvasReady}
        />
      )}

      {/* Menu Overlay */}
      {gameState === GameState.MENU && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-sky-100 z-10 p-4">
          <h1 className="text-6xl font-bold text-sky-600 mb-2 animate-bounce-slow text-center">Tiny Puzzles</h1>
          <p className="text-xl text-sky-400 mb-8 font-medium">Choose a game to play!</p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl w-full">
            {GAME_MENU.map((game) => (
              <button
                key={game.id}
                onClick={() => handleStartGame(game.mode)}
                className={`
                  group relative p-6 rounded-3xl transition-all duration-200
                  ${game.color} ${game.shadow} shadow-[0_8px_0]
                  hover:-translate-y-1 hover:shadow-[0_12px_0]
                  active:translate-y-2 active:shadow-[0_2px_0]
                  flex items-center gap-6
                `}
              >
                <div className="bg-white/30 p-4 rounded-2xl text-white">
                  {renderIcon(game.icon, 48)}
                </div>
                <div className="text-left">
                  <h2 className={`text-3xl font-bold text-white mb-1`}>{game.title}</h2>
                  <p className="text-white/90 text-lg">{game.description}</p>
                </div>
              </button>
            ))}
          </div>
          
          <div className="mt-12 flex items-center gap-3 text-sky-400 font-medium text-lg bg-white/50 px-6 py-3 rounded-full">
            <span>🔊 Turn on sound for your AI helper!</span>
          </div>
        </div>
      )}

      {/* Win Overlay */}
      {gameState === GameState.WON && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-yellow-100/90 z-20 backdrop-blur-sm">
           <h1 className="text-6xl font-bold text-orange-500 mb-6 animate-bounce">GREAT JOB!</h1>
           <div className="text-9xl mb-12">🎉</div>
           <div className="flex gap-4">
             <button 
               onClick={returnToMenu}
               className="px-8 py-4 bg-sky-400 text-white text-2xl font-bold rounded-full shadow-[0_6px_0_rgb(14,165,233)] active:shadow-none active:translate-y-2 hover:bg-sky-500 transition-all"
              >
               Back to Menu
             </button>
             <button 
               onClick={() => {
                  setCurrentLevelIdx(0);
                  setGameState(GameState.PLAYING);
               }}
               className="px-8 py-4 bg-green-400 text-white text-2xl font-bold rounded-full shadow-[0_6px_0_rgb(22,163,74)] active:shadow-none active:translate-y-2 hover:bg-green-500 transition-all"
              >
               Play Again
             </button>
           </div>
        </div>
      )}

      {/* Controls / Status HUD */}
      <div className="absolute top-4 right-4 flex gap-4 z-30">
        
        {/* Connection Status / Mic Toggle */}
        <button 
          onClick={toggleMic}
          className={`
            p-4 rounded-full shadow-lg transition-all duration-300 flex items-center justify-center
            ${isLiveConnected ? 'bg-green-400 hover:bg-green-500' : 'bg-gray-300 hover:bg-gray-400'}
          `}
          style={{ transform: isLiveConnected ? `scale(${pulseScale})` : 'scale(1)' }}
        >
          {isLiveConnected ? (
            <div className="relative">
               <Mic size={32} color="white" />
               <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-ping" />
            </div>
          ) : (
            <MicOff size={32} color="white" />
          )}
        </button>
      </div>

      {/* Home Button (Only when playing) */}
      {gameState === GameState.PLAYING && (
        <div className="absolute top-4 left-4 z-30 flex gap-4">
          <button 
             onClick={returnToMenu}
             className="bg-white/80 hover:bg-white backdrop-blur rounded-full p-3 shadow-sm border-2 border-sky-100 text-sky-500"
          >
             <Home size={28} />
          </button>
          
          <button 
             onClick={replayInstruction}
             className="bg-white/80 hover:bg-white backdrop-blur rounded-full p-3 shadow-sm border-2 border-sky-100 text-sky-500"
          >
             <Volume2 size={28} />
          </button>
          
          <div className="bg-white/80 backdrop-blur rounded-2xl px-6 py-2 shadow-sm border-2 border-sky-100 flex items-center">
             <span className="text-xl font-bold text-sky-500">
               {activeLevels[currentLevelIdx]?.title}
             </span>
          </div>
        </div>
      )}

      {/* Error Toast */}
      {error && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-red-100 border-2 border-red-400 text-red-700 px-6 py-3 rounded-xl shadow-xl z-50 animate-bounce">
          <p className="font-bold">Oops! Connection Error</p>
          <p className="text-sm">{error}</p>
        </div>
      )}
      
    </div>
  );
}