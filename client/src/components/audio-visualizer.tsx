import { motion } from 'framer-motion';
import { generateAudioBars } from '@/lib/text-analyzer';

interface AudioVisualizerProps {
  isActive: boolean;
  mode?: 'listening' | 'speaking' | 'idle';
  text?: string;
}

export function AudioVisualizer({ isActive, mode = 'idle', text = '' }: AudioVisualizerProps) {
  const barCount = 12;
  const bars = generateAudioBars(text, barCount);
  
  // Stagger animation based on bar intensity
  const getBarAnimation = (index: number, baseHeight: number) => {
    if (!isActive) {
      return { height: 10, opacity: 0.2 };
    }

    if (mode === 'speaking') {
      // Animate around the generated height
      return {
        height: [baseHeight * 0.6, baseHeight, baseHeight * 0.7],
        opacity: 0.9,
        transition: {
          repeat: Infinity,
          duration: 0.4 + Math.random() * 0.2,
          repeatType: "loop" as const,
          delay: (index / barCount) * 0.1
        }
      };
    } else if (mode === 'listening') {
      return {
        height: [15, 35 + Math.random() * 15, 15],
        opacity: 0.7,
        transition: {
          repeat: Infinity,
          duration: 0.6 + Math.random() * 0.3,
          repeatType: "loop" as const,
          delay: index * 0.05
        }
      };
    }

    // Idle
    return {
      height: [10, 12, 10],
      opacity: 0.3,
      transition: {
        repeat: Infinity,
        duration: 2,
        repeatType: "loop" as const
      }
    };
  };

  return (
    <div className="flex items-center justify-center gap-1 h-24 w-full">
      {Array.from({ length: barCount }).map((_, i) => (
        <motion.div
          key={i}
          className="w-2 rounded-full bg-primary"
          animate={getBarAnimation(i, bars[i])}
          initial={{ height: 10, opacity: 0.2 }}
        />
      ))}
    </div>
  );
}
