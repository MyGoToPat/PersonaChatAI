/**
 * Learning Style Detection for Pat
 * Detects Visual, Auditory, Kinesthetic preferences from user language
 */

export interface LearningStyleScores {
  visual: number;
  auditory: number;
  kinesthetic: number;
}

const PATTERNS = {
  visual: {
    high: [/show me/i, /what does it look like/i, /picture/i, /diagram/i, /visualize/i, /can you draw/i, /image/i],
    medium: [/looks like/i, /see what you mean/i, /clearly/i, /view/i, /appears/i, /perspective/i],
  },
  auditory: {
    high: [/explain it/i, /walk me through/i, /tell me about/i, /sounds like/i, /talk me through/i, /describe/i],
    medium: [/heard that/i, /listen/i, /tell me/i, /say/i, /word for word/i, /in other words/i],
  },
  kinesthetic: {
    high: [/let me try/i, /how do i do/i, /hands.?on/i, /practice/i, /try it/i, /actually do/i, /give me steps/i],
    medium: [/feel like/i, /concrete/i, /practical/i, /grasp/i, /get a grip/i, /solid/i],
  },
};

export function detectLearningSignals(input: string): Partial<LearningStyleScores> {
  const scores: Partial<LearningStyleScores> = {};
  
  for (const [style, patterns] of Object.entries(PATTERNS)) {
    const styleKey = style as keyof LearningStyleScores;
    
    for (const pattern of patterns.high) {
      if (pattern.test(input)) {
        scores[styleKey] = 5;
        break;
      }
    }
    
    if (!scores[styleKey]) {
      for (const pattern of patterns.medium) {
        if (pattern.test(input)) {
          scores[styleKey] = 2;
          break;
        }
      }
    }
  }
  
  return scores;
}

export function updateScores(
  current: LearningStyleScores,
  detected: Partial<LearningStyleScores>
): LearningStyleScores {
  return {
    visual: Math.min(100, Math.max(10, current.visual + (detected.visual || 0) - 0.5)),
    auditory: Math.min(100, Math.max(10, current.auditory + (detected.auditory || 0) - 0.5)),
    kinesthetic: Math.min(100, Math.max(10, current.kinesthetic + (detected.kinesthetic || 0) - 0.5)),
  };
}

export function getDominantStyle(scores: LearningStyleScores): 'visual' | 'auditory' | 'kinesthetic' | 'balanced' {
  const max = Math.max(scores.visual, scores.auditory, scores.kinesthetic);
  const threshold = 15;
  
  if (scores.visual >= max && scores.visual - scores.auditory >= threshold && scores.visual - scores.kinesthetic >= threshold) {
    return 'visual';
  }
  if (scores.auditory >= max && scores.auditory - scores.visual >= threshold && scores.auditory - scores.kinesthetic >= threshold) {
    return 'auditory';
  }
  if (scores.kinesthetic >= max && scores.kinesthetic - scores.visual >= threshold && scores.kinesthetic - scores.auditory >= threshold) {
    return 'kinesthetic';
  }
  return 'balanced';
}

export function getLearningStylePromptAddition(scores: LearningStyleScores): string {
  const dominant = getDominantStyle(scores);
  
  switch (dominant) {
    case 'visual':
      return `

## Detected User Preference
This user learns best VISUALLY. Prioritize:
- Imagery and spatial descriptions: "Picture this..." "Imagine..."
- Comparisons and analogies that paint pictures
- Describing how things look, relate, or connect
- Location language: "on top of", "connected to", "flows from"`;

    case 'auditory':
      return `

## Detected User Preference
This user learns best through LISTENING. Prioritize:
- Narrative and storytelling: "So here's what happens..."
- Step-by-step verbal walkthroughs
- Rhythm and repetition for key concepts
- Thinking out loud: "The way I'd approach this is..."`;

    case 'kinesthetic':
      return `

## Detected User Preference
This user learns best by DOING. Prioritize:
- Action steps they can try immediately
- Hands-on examples and exercises
- "Try this..." and "Here's what you can do right now..."
- Breaking things into concrete, actionable steps`;

    default:
      return '';
  }
}
