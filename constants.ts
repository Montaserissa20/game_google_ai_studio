import { LevelConfig, ShapeType, GameMode } from "./types";

export const COLORS = {
  red: '#FF6B6B',
  blue: '#4ECDC4',
  green: '#95E1D3',
  yellow: '#FCE38A',
  purple: '#A8D8EA',
  orange: '#FFAA71',
  background: '#f0f9ff',
  text: '#2C3E50',
  cardBack: '#FF8A65'
};

export const LEVELS: LevelConfig[] = [
  {
    levelNumber: 1,
    mode: GameMode.SHAPE_MATCH,
    pieceCount: 2,
    shapes: [ShapeType.CIRCLE, ShapeType.SQUARE],
    title: "Level 1: Shapes",
    spokenInstruction: "Let's play with shapes! Can you drag the shapes to the matching spots?"
  },
  {
    levelNumber: 2,
    mode: GameMode.SHAPE_MATCH,
    pieceCount: 3,
    shapes: [ShapeType.TRIANGLE, ShapeType.STAR, ShapeType.CIRCLE],
    title: "Level 2: More Shapes",
    spokenInstruction: "Look at all these shapes! Put them where they belong!"
  },
  {
    levelNumber: 3,
    mode: GameMode.SHAPE_MATCH,
    pieceCount: 4,
    shapes: [ShapeType.HEART, ShapeType.SQUARE, ShapeType.TRIANGLE, ShapeType.STAR],
    title: "Level 3: Super Star",
    spokenInstruction: "You are doing great! Now let's match even more shapes!"
  },
  {
    levelNumber: 4,
    mode: GameMode.MEMORY,
    title: "Memory Match",
    pairs: ['🐶', '🐱', '🐰', '🐼'],
    spokenInstruction: "It's memory time! Tap the cards to find the matching animal pairs!"
  },
  {
    levelNumber: 5,
    mode: GameMode.DRAWING,
    title: "Draw a Flower 🌸",
    drawPrompt: "Draw a beautiful flower!",
    spokenInstruction: "Time to be an artist! Use your finger to draw a beautiful flower!"
  },
  {
    levelNumber: 6,
    mode: GameMode.ANIMAL_FEED,
    title: "Feed the Animals",
    feedPairs: [
      { animal: '🐰', food: '🥕' },
      { animal: '🐵', food: '🍌' },
      { animal: '🐶', food: '🦴' }
    ],
    spokenInstruction: "The animals are hungry! Drag the yummy food to the animal that likes it!"
  }
];

export const GAME_MENU = [
  {
    id: 'shapes',
    title: 'Shape World',
    mode: GameMode.SHAPE_MATCH,
    icon: 'Shapes',
    color: 'bg-orange-400',
    shadow: 'shadow-orange-600',
    textColor: 'text-orange-900',
    description: 'Match the shapes!'
  },
  {
    id: 'memory',
    title: 'Memory Cards',
    mode: GameMode.MEMORY,
    icon: 'Grid2X2',
    color: 'bg-green-400',
    shadow: 'shadow-green-600',
    textColor: 'text-green-900',
    description: 'Find the pairs!'
  },
  {
    id: 'drawing',
    title: 'Magic Draw',
    mode: GameMode.DRAWING,
    icon: 'Pencil',
    color: 'bg-purple-400',
    shadow: 'shadow-purple-600',
    textColor: 'text-purple-900',
    description: 'Draw something fun!'
  },
  {
    id: 'animals',
    title: 'Feed Animals',
    mode: GameMode.ANIMAL_FEED,
    icon: 'Utensils',
    color: 'bg-red-400',
    shadow: 'shadow-red-600',
    textColor: 'text-red-900',
    description: 'Yum yum yum!'
  }
];

export const SYSTEM_INSTRUCTION = `You are a cheerful, encouraging, and friendly companion for a child (approx. 4-5 years old) playing a variety of puzzle games.
You can see the game screen.
Levels include:
1. Shape Matching: Drag shapes to outlines.
2. Memory Match: Flip cards to find pairs.
3. Drawing: Freehand drawing.
4. Animal Feed: Drag food to the correct animal.

Your goal is to guide them if they get stuck and celebrate when they succeed.
- Keep sentences short, simple, and enthusiastic.
- If they are playing Memory, help them remember where cards are (e.g., "I think we saw the cat over there!").
- If they are drawing, compliment their art creatively.
- If they are feeding animals, prompt them like "What does the bunny eat?".
- Do not control the game, just guide.`;

export const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';
export const TTS_MODEL_NAME = 'gemini-2.5-flash-preview-tts';