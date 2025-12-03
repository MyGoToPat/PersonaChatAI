import { motion, Variants } from 'framer-motion';

interface AudioVisualizerProps {
  isActive: boolean;
  mode?: 'listening' | 'speaking' | 'idle';
}

export function AudioVisualizer({ isActive, mode = 'idle' }: AudioVisualizerProps) {
  const bars = 12; // Number of bars in the visualizer
  
  // Different animation variants for different states
  const variants: Variants = {
    idle: {
      height: [10, 15, 10],
      opacity: 0.3,
      transition: {
        repeat: Infinity,
        duration: 2,
        ease: "easeInOut"
      }
    },
    listening: (i: number) => ({
      height: [15, 30 + Math.random() * 20, 15],
      opacity: 0.8,
      backgroundColor: "hsl(35, 90%, 55%)", // Gold
      transition: {
        repeat: Infinity,
        duration: 0.5 + Math.random() * 0.5,
        repeatType: "reverse",
        delay: i * 0.05
      }
    }),
    speaking: (i: number) => ({
      height: [15, 40 + Math.random() * 40, 15],
      opacity: 1,
      backgroundColor: "hsl(35, 90%, 55%)", // Gold
      transition: {
        repeat: Infinity,
        duration: 0.3 + Math.random() * 0.3,
        repeatType: "reverse",
        delay: i * 0.02
      }
    })
  };

  return (
    <div className="flex items-center justify-center gap-1 h-32 w-full">
      {Array.from({ length: bars }).map((_, i) => (
        <motion.div
          key={i}
          className="w-2 rounded-full bg-primary/50"
          custom={i}
          variants={variants}
          animate={isActive ? mode : 'idle'}
          initial="idle"
        />
      ))}
    </div>
  );
}
