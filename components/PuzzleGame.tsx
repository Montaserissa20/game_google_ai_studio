import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameMode, LevelConfig, PuzzlePiece, ShapeType } from '../types';
import { COLORS } from '../constants';

interface PuzzleGameProps {
  levelConfig: LevelConfig;
  onLevelComplete: () => void;
  onCanvasReady: (canvas: HTMLCanvasElement) => void;
}

const SHAPE_SIZE = 80;
const CARD_WIDTH = 100;
const CARD_HEIGHT = 140;

export const PuzzleGame: React.FC<PuzzleGameProps> = ({ levelConfig, onLevelComplete, onCanvasReady }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Generic State
  const [pieces, setPieces] = useState<PuzzlePiece[]>([]);
  const [draggedPieceId, setDraggedPieceId] = useState<string | null>(null);
  const [celebrationConfetti, setCelebrationConfetti] = useState<{x: number, y: number, color: string, speed: number}[]>([]);
  
  // Drawing State
  const [drawingPaths, setDrawingPaths] = useState<{x: number, y: number}[][]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [lastDrawTime, setLastDrawTime] = useState(0);

  // Memory State
  const [flippedCards, setFlippedCards] = useState<string[]>([]);
  const [isProcessingMatch, setIsProcessingMatch] = useState(false);

  // Initialize Level
  useEffect(() => {
    setCelebrationConfetti([]);
    setDraggedPieceId(null);
    setIsDrawing(false);
    setDrawingPaths([]);
    setFlippedCards([]);
    setIsProcessingMatch(false);

    const { width, height } = window.innerWidth > 0 ? { width: window.innerWidth, height: window.innerHeight } : { width: 800, height: 600 };

    if (levelConfig.mode === GameMode.SHAPE_MATCH && levelConfig.shapes) {
      // Setup Shape Match
      const newPieces: PuzzlePiece[] = levelConfig.shapes.map((shape, index) => {
        const totalWidth = (levelConfig.shapes!.length) * 150;
        const startX = (width - totalWidth) / 2 + 75;
        const randomX = Math.random() * (width - 200) + 100;
        const randomY = height - 200 + (Math.random() * 100);

        return {
          id: `shape-${index}`,
          type: shape,
          color: Object.values(COLORS)[index % 6],
          x: randomX,
          y: randomY,
          targetX: startX + (index * 150),
          targetY: 150,
          isPlaced: false,
          rotation: Math.random() * 0.5 - 0.25
        };
      });
      setPieces(newPieces);

    } else if (levelConfig.mode === GameMode.MEMORY && levelConfig.pairs) {
      // Setup Memory
      const allCards = [...levelConfig.pairs, ...levelConfig.pairs];
      // Shuffle
      for (let i = allCards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [allCards[i], allCards[j]] = [allCards[j], allCards[i]];
      }

      const cols = 4;
      const spacing = 20;
      const startX = (width - (cols * CARD_WIDTH + (cols - 1) * spacing)) / 2;
      const startY = 150;

      const newPieces: PuzzlePiece[] = allCards.map((emoji, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        return {
          id: `card-${index}`,
          content: emoji,
          color: COLORS.cardBack,
          x: startX + col * (CARD_WIDTH + spacing) + CARD_WIDTH/2,
          y: startY + row * (CARD_HEIGHT + spacing) + CARD_HEIGHT/2,
          targetX: 0, targetY: 0, // Unused
          isPlaced: false, // Used as 'isMatched'
          isFlipped: false,
          rotation: 0
        };
      });
      setPieces(newPieces);

    } else if (levelConfig.mode === GameMode.ANIMAL_FEED && levelConfig.feedPairs) {
      // Setup Animal Feed
      // Create Animals (Targets) and Food (Draggables)
      const newPieces: PuzzlePiece[] = [];
      const totalWidth = levelConfig.feedPairs.length * 200;
      const startX = (width - totalWidth) / 2 + 100;

      levelConfig.feedPairs.forEach((pair, index) => {
         // Animal (Target)
         newPieces.push({
            id: `animal-${index}`,
            content: pair.animal,
            color: 'transparent',
            x: startX + (index * 200),
            y: 150,
            targetX: startX + (index * 200),
            targetY: 150,
            isPlaced: true, // Animals are static
            rotation: 0,
            type: ShapeType.CIRCLE // Used for hit detection radius
         });
         
         // Food (Draggable)
         newPieces.push({
            id: `food-${index}`,
            content: pair.food,
            color: 'transparent',
            x: Math.random() * (width - 200) + 100,
            y: height - 200 + (Math.random() * 100),
            targetX: startX + (index * 200), // Target is the matching animal
            targetY: 150,
            isPlaced: false,
            rotation: Math.random() * 0.4 - 0.2
         });
      });
      setPieces(newPieces);
    }

  }, [levelConfig]);

  // Provide canvas ref
  useEffect(() => {
    if (canvasRef.current) onCanvasReady(canvasRef.current);
  }, [onCanvasReady]);

  // Game Loop
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#E0F7FA');
    gradient.addColorStop(1, '#B2EBF2');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Title
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 30px Fredoka';
    ctx.textAlign = 'center';
    ctx.fillText(levelConfig.title, canvas.width / 2, 60);

    // Mode Specific Rendering
    if (levelConfig.mode === GameMode.SHAPE_MATCH) {
      drawShapeMatch(ctx, pieces, draggedPieceId);
    } else if (levelConfig.mode === GameMode.MEMORY) {
      drawMemory(ctx, pieces);
    } else if (levelConfig.mode === GameMode.DRAWING) {
      drawDrawingMode(ctx, drawingPaths, levelConfig.drawPrompt || "");
    } else if (levelConfig.mode === GameMode.ANIMAL_FEED) {
      drawAnimalFeed(ctx, pieces, draggedPieceId);
    }

    // Confetti
    celebrationConfetti.forEach(conf => {
      ctx.beginPath();
      ctx.fillStyle = conf.color;
      ctx.arc(conf.x, conf.y, 8, 0, Math.PI * 2);
      ctx.fill();
      conf.y += conf.speed;
      conf.x += Math.sin(conf.y * 0.1) * 2;
    });

  }, [pieces, draggedPieceId, celebrationConfetti, drawingPaths, levelConfig]);

  // Animation Loop
  useEffect(() => {
    let animId: number;
    const render = () => {
      draw();
      animId = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(animId);
  }, [draw]);

  // Drawing Completion Check
  useEffect(() => {
    if (levelConfig.mode === GameMode.DRAWING && drawingPaths.length > 5) {
      // If user stops drawing for 3 seconds, assume finished
      const timeout = setTimeout(() => {
         triggerCelebration();
         setTimeout(onLevelComplete, 3000);
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [drawingPaths, levelConfig.mode, onLevelComplete]);

  // Input Handlers
  const handleStart = (clientX: number, clientY: number) => {
    if (celebrationConfetti.length > 0) return;

    if (levelConfig.mode === GameMode.DRAWING) {
      setIsDrawing(true);
      setDrawingPaths(prev => [...prev, [{x: clientX, y: clientY}]]);
      return;
    }

    if (levelConfig.mode === GameMode.MEMORY) {
      if (isProcessingMatch) return;
      // Check click on card
      const clickedCard = pieces.find(p => 
        !p.isPlaced && !p.isFlipped &&
        Math.abs(clientX - p.x) < CARD_WIDTH/2 &&
        Math.abs(clientY - p.y) < CARD_HEIGHT/2
      );
      
      if (clickedCard) {
         handleCardFlip(clickedCard);
      }
      return;
    }

    // Drag Logic (Shape Match & Animal Feed)
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      if (p.isPlaced) continue;
      
      const dx = clientX - p.x;
      const dy = clientY - p.y;
      // Hit detection
      const hitDist = p.content ? 50 : SHAPE_SIZE; // Emoji slightly bigger radius?
      if (Math.sqrt(dx*dx + dy*dy) < hitDist) {
        setDraggedPieceId(p.id);
        // Move to front
        const newPieces = [...pieces];
        newPieces.splice(i, 1);
        newPieces.push(p);
        setPieces(newPieces);
        break;
      }
    }
  };

  const handleMove = (clientX: number, clientY: number) => {
    if (levelConfig.mode === GameMode.DRAWING) {
      if (!isDrawing) return;
      setDrawingPaths(prev => {
        const lastPath = prev[prev.length - 1];
        if (!lastPath) return prev;
        return [...prev.slice(0, -1), [...lastPath, {x: clientX, y: clientY}]];
      });
      return;
    }

    if (draggedPieceId) {
      setPieces(prev => prev.map(p => {
        if (p.id === draggedPieceId) {
          return { ...p, x: clientX, y: clientY, rotation: 0 };
        }
        return p;
      }));
    }
  };

  const handleEnd = () => {
    if (levelConfig.mode === GameMode.DRAWING) {
      setIsDrawing(false);
      return;
    }

    if (!draggedPieceId) return;

    const piece = pieces.find(p => p.id === draggedPieceId);
    if (piece) {
      // Check snap
      const dist = Math.sqrt(
        Math.pow(piece.x - piece.targetX, 2) + 
        Math.pow(piece.y - piece.targetY, 2)
      );

      if (dist < 80) { // Snap threshold
        // Snap!
        setPieces(prev => prev.map(p => {
          if (p.id === draggedPieceId) {
            return { ...p, x: p.targetX, y: p.targetY, isPlaced: true, rotation: 0 };
          }
          return p;
        }));
        
        // Check win
        const allPlaced = pieces.filter(p => !p.isPlaced).length <= 1; // "1" because the current one is just being placed
        if (allPlaced) {
           triggerCelebration();
           setTimeout(onLevelComplete, 3000);
        }
      }
    }
    setDraggedPieceId(null);
  };

  const handleCardFlip = (card: PuzzlePiece) => {
    if (flippedCards.length >= 2) return;

    // Flip it
    const newPieces = pieces.map(p => p.id === card.id ? {...p, isFlipped: true} : p);
    setPieces(newPieces);
    
    const newFlipped = [...flippedCards, card.id];
    setFlippedCards(newFlipped);

    if (newFlipped.length === 2) {
      setIsProcessingMatch(true);
      const c1 = newPieces.find(p => p.id === newFlipped[0]);
      const c2 = newPieces.find(p => p.id === newFlipped[1]);

      if (c1?.content === c2?.content) {
        // Match!
        setTimeout(() => {
          setPieces(prev => prev.map(p => 
            (p.id === c1!.id || p.id === c2!.id) ? {...p, isMatched: true, isPlaced: true} : p
          ));
          setFlippedCards([]);
          setIsProcessingMatch(false);
          
          // Win check
          const allMatched = newPieces.every(p => p.isMatched || p.id === c1!.id || p.id === c2!.id);
          if (allMatched) {
            triggerCelebration();
            setTimeout(onLevelComplete, 3000);
          }
        }, 1000);
      } else {
        // No match
        setTimeout(() => {
          setPieces(prev => prev.map(p => 
            (p.id === c1!.id || p.id === c2!.id) ? {...p, isFlipped: false} : p
          ));
          setFlippedCards([]);
          setIsProcessingMatch(false);
        }, 1500);
      }
    }
  };

  const triggerCelebration = () => {
    const confetti = [];
    for(let i=0; i<80; i++) {
        confetti.push({
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight / 2, 
            color: Object.values(COLORS)[Math.floor(Math.random()*5)],
            speed: Math.random() * 3 + 2
        });
    }
    setCelebrationConfetti(confetti);
  };

  // Resize Listener
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute top-0 left-0 touch-none cursor-pointer"
      onMouseDown={e => handleStart(e.clientX, e.clientY)}
      onMouseMove={e => handleMove(e.clientX, e.clientY)}
      onMouseUp={handleEnd}
      onTouchStart={e => handleStart(e.touches[0].clientX, e.touches[0].clientY)}
      onTouchMove={e => handleMove(e.touches[0].clientX, e.touches[0].clientY)}
      onTouchEnd={handleEnd}
    />
  );
};

// --- Render Helpers ---

function drawShapeMatch(ctx: CanvasRenderingContext2D, pieces: PuzzlePiece[], draggedId: string | null) {
  // Targets
  pieces.forEach(piece => {
    ctx.save();
    ctx.translate(piece.targetX, piece.targetY);
    ctx.strokeStyle = '#90A4AE';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 5]);
    if (piece.type) drawShape(ctx, piece.type, SHAPE_SIZE);
    ctx.stroke();
    ctx.restore();
  });
  
  // Connectors
  if (draggedId) {
    const p = pieces.find(pi => pi.id === draggedId);
    if (p && !p.isPlaced) {
       ctx.beginPath();
       ctx.moveTo(p.x, p.y);
       ctx.lineTo(p.targetX, p.targetY);
       ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
       ctx.lineWidth = 2;
       ctx.setLineDash([5, 5]);
       ctx.stroke();
    }
  }

  // Pieces
  pieces.forEach(piece => {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    if (!piece.isPlaced) ctx.rotate(piece.rotation);
    
    ctx.fillStyle = piece.color;
    ctx.shadowColor = 'rgba(0,0,0,0.2)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;

    if (piece.type) {
       drawShape(ctx, piece.type, SHAPE_SIZE);
       ctx.fill();
       ctx.strokeStyle = 'white';
       ctx.lineWidth = 4;
       ctx.setLineDash([]);
       ctx.stroke();
       
       // Simple face
       ctx.fillStyle = 'white';
       ctx.beginPath();
       ctx.arc(-15, -10, 5, 0, Math.PI * 2);
       ctx.arc(15, -10, 5, 0, Math.PI * 2);
       ctx.fill();
       ctx.beginPath();
       ctx.strokeStyle = 'white';
       ctx.lineWidth = 3;
       ctx.arc(0, 5, 10, 0, Math.PI, false);
       ctx.stroke();
    }
    ctx.restore();
  });
}

function drawMemory(ctx: CanvasRenderingContext2D, pieces: PuzzlePiece[]) {
  pieces.forEach(piece => {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    
    if (piece.isFlipped || piece.isMatched) {
      // Front
      ctx.fillStyle = 'white';
      ctx.shadowColor = 'rgba(0,0,0,0.1)';
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.roundRect(-CARD_WIDTH/2, -CARD_HEIGHT/2, CARD_WIDTH, CARD_HEIGHT, 10);
      ctx.fill();
      ctx.stroke();
      
      // Emoji
      ctx.font = '60px Arial';
      ctx.fillStyle = 'black';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(piece.content || '?', 0, 0);
    } else {
      // Back
      ctx.fillStyle = COLORS.cardBack;
      ctx.shadowColor = 'rgba(0,0,0,0.2)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 3;
      ctx.beginPath();
      ctx.roundRect(-CARD_WIDTH/2, -CARD_HEIGHT/2, CARD_WIDTH, CARD_HEIGHT, 10);
      ctx.fill();
      
      // Pattern
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-CARD_WIDTH/2 + 10, -CARD_HEIGHT/2 + 10);
      ctx.lineTo(CARD_WIDTH/2 - 10, CARD_HEIGHT/2 - 10);
      ctx.moveTo(CARD_WIDTH/2 - 10, -CARD_HEIGHT/2 + 10);
      ctx.lineTo(-CARD_WIDTH/2 + 10, CARD_HEIGHT/2 - 10);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawDrawingMode(ctx: CanvasRenderingContext2D, paths: {x:number,y:number}[][], prompt: string) {
    ctx.fillStyle = 'white';
    ctx.fillRect(50, 100, ctx.canvas.width - 100, ctx.canvas.height - 150);
    
    // Paper shadow
    ctx.shadowColor = 'rgba(0,0,0,0.1)';
    ctx.shadowBlur = 20;
    ctx.strokeStyle = '#e0e0e0';
    ctx.strokeRect(50, 100, ctx.canvas.width - 100, ctx.canvas.height - 150);
    ctx.shadowColor = 'transparent';

    // Paths
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = COLORS.text;
    
    paths.forEach(path => {
        if (path.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for(let i=1; i<path.length; i++) {
            ctx.lineTo(path[i].x, path[i].y);
        }
        ctx.stroke();
    });

    // Prompt
    ctx.font = '24px Fredoka';
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.fillText(prompt, ctx.canvas.width/2, 140);
}

function drawAnimalFeed(ctx: CanvasRenderingContext2D, pieces: PuzzlePiece[], draggedId: string | null) {
  // Draw Animals (Targets)
  pieces.filter(p => p.isPlaced && p.id.startsWith('animal')).forEach(piece => {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.font = '80px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(piece.content || '', 0, 0);
      
      // Name tag or plate?
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(0,0,0,0.1)';
      ctx.lineWidth = 4;
      ctx.arc(0, 0, 60, 0, Math.PI*2);
      ctx.stroke();
      ctx.restore();
  });

  // Connectors
  if (draggedId) {
     const p = pieces.find(pi => pi.id === draggedId);
     if (p) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.targetX, p.targetY);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
     }
  }

  // Draw Food (Draggables)
  pieces.filter(p => p.id.startsWith('food')).forEach(piece => {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      
      if (!piece.isPlaced) {
         ctx.shadowColor = 'rgba(0,0,0,0.2)';
         ctx.shadowBlur = 10;
         ctx.shadowOffsetY = 5;
      }

      ctx.font = '60px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(piece.content || '', 0, 0);
      ctx.restore();
  });
}

function drawShape(ctx: CanvasRenderingContext2D, type: ShapeType, size: number) {
  ctx.beginPath();
  switch (type) {
    case ShapeType.CIRCLE:
      ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
      break;
    case ShapeType.SQUARE:
      ctx.rect(-size/2, -size/2, size, size);
      break;
    case ShapeType.TRIANGLE:
      ctx.moveTo(0, -size/2);
      ctx.lineTo(size/2, size/2);
      ctx.lineTo(-size/2, size/2);
      ctx.closePath();
      break;
    case ShapeType.STAR:
       for (let i = 0; i < 5; i++) {
          ctx.lineTo(Math.cos((18 + i * 72) * Math.PI / 180) * size/2,
                     -Math.sin((18 + i * 72) * Math.PI / 180) * size/2);
          ctx.lineTo(Math.cos((54 + i * 72) * Math.PI / 180) * size/4,
                     -Math.sin((54 + i * 72) * Math.PI / 180) * size/4);
       }
       ctx.closePath();
       break;
    case ShapeType.HEART:
        ctx.moveTo(0, size * 0.2);
        ctx.bezierCurveTo(0, -size/4, -size/2, -size/4, -size/2, size * 0.2);
        ctx.bezierCurveTo(-size/2, size * 0.5, 0, size * 0.6, 0, size * 0.8);
        ctx.bezierCurveTo(0, size * 0.6, size/2, size * 0.5, size/2, size * 0.2);
        ctx.bezierCurveTo(size/2, -size/4, 0, -size/4, 0, size * 0.2);
        ctx.closePath();
        break;
  }
}