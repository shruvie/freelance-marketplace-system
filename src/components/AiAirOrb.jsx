'use client';

import { motion } from 'framer-motion';

export default function AiAirOrb({ sizeClass = 'w-10 h-10', className = '' }) {
  return (
    <div
      className={`${sizeClass} rounded-full relative overflow-hidden bg-[#050806] shrink-0 select-none ${className}`}
    >
      {/* Drifting emerald air stream 1 */}
      <motion.div
        animate={{
          x: ['-28%', '24%', '-14%', '-28%'],
          y: ['-22%', '20%', '-10%', '-22%'],
          scale: [1, 1.24, 0.92, 1],
          rotate: [0, 120, 240, 360],
        }}
        transition={{
          duration: 7.5,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -inset-2 rounded-full blur-[5px] pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 35% 35%, rgba(52, 211, 153, 0.95) 0%, rgba(16, 185, 129, 0.65) 42%, rgba(5, 150, 105, 0) 75%)',
        }}
      />

      {/* Counter-drifting bright mint/emerald air plume 2 */}
      <motion.div
        animate={{
          x: ['26%', '-22%', '16%', '26%'],
          y: ['24%', '-20%', '12%', '24%'],
          scale: [1.15, 0.85, 1.22, 1.15],
        }}
        transition={{
          duration: 5.8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -inset-2 rounded-full blur-[6px] pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 70% 70%, rgba(110, 231, 183, 0.88) 0%, rgba(4, 120, 87, 0.55) 45%, rgba(0, 0, 0, 0) 76%)',
        }}
      />

      {/* Swirling black shadow air pocket */}
      <motion.div
        animate={{
          x: ['-18%', '22%', '-16%', '-18%'],
          y: ['18%', '-18%', '22%', '18%'],
          scale: [0.95, 1.2, 1, 0.95],
        }}
        transition={{
          duration: 6.4,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -inset-1 rounded-full blur-[4px] pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(3, 5, 4, 0.92) 0%, rgba(5, 10, 7, 0.55) 45%, transparent 75%)',
        }}
      />

      {/* Subtle glass rim highlight */}
      <div className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/20 shadow-[inset_0_1px_2px_rgba(255,255,255,0.28)] pointer-events-none" />
    </div>
  );
}
