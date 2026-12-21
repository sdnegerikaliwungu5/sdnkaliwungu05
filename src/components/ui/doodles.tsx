'use client'

import { motion } from 'framer-motion'

interface DoodleUnderlineProps {
  className?: string
  color?: string
  width?: string
}

export function DoodleUnderline({ className = '', color = 'currentColor', width = '100%' }: DoodleUnderlineProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 200 12"
      fill="none"
      preserveAspectRatio="none"
      style={{ width, height: '12px' }}
    >
      <path
        d="M2 8C15 3 30 10 50 6C70 2 85 10 105 7C125 4 140 11 160 6C175 3 190 9 198 5"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.6"
      />
    </svg>
  )
}

interface DoodleSquiggleProps {
  className?: string
  color?: string
}

export function DoodleSquiggle({ className = '', color = 'currentColor' }: DoodleSquiggleProps) {
  return (
    <svg className={className} viewBox="0 0 200 16" fill="none" style={{ width: '120px', height: '16px' }}>
      <path
        d="M2 8C8 2 14 14 20 8C26 2 32 14 38 8C44 2 50 14 56 8C62 2 68 14 74 8C80 2 86 14 92 8C98 2 104 14 110 8C116 2 122 14 128 8C134 2 140 14 146 8C152 2 158 14 164 8C170 2 176 14 182 8C188 2 194 14 198 8"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.5"
      />
    </svg>
  )
}

interface DoodleCircleProps {
  className?: string
  color?: string
  size?: string
  dashed?: boolean
}

export function DoodleCircle({ className = '', color = 'currentColor', size = '40px', dashed = false }: DoodleCircleProps) {
  return (
    <svg className={className} viewBox="0 0 50 50" fill="none" style={{ width: size, height: size }}>
      <path
        d="M25 3C13 3 3 13 3 25C3 37 13 47 25 47C37 47 47 37 47 25C47 13 37 3 25 3Z"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dashed ? '6 4' : 'none'}
        opacity="0.5"
      />
    </svg>
  )
}

interface DoodleStarProps {
  className?: string
  color?: string
  size?: string
}

export function DoodleStar({ className = '', color = 'currentColor', size = '24px' }: DoodleStarProps) {
  return (
    <svg className={className} viewBox="0 0 30 30" fill="none" style={{ width: size, height: size }}>
      <path
        d="M15 3L17.5 11.5H26L19 16.5L21.5 25L15 20L8.5 25L11 16.5L4 11.5H12.5L15 3Z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity="0.5"
      />
    </svg>
  )
}

interface DoodleArrowProps {
  className?: string
  color?: string
  direction?: 'right' | 'left' | 'down'
}

export function DoodleArrow({ className = '', color = 'currentColor', direction = 'right' }: DoodleArrowProps) {
  const paths = {
    right: 'M4 14C12 8 18 18 26 12L36 8',
    left: 'M36 14C28 8 22 18 14 12L4 8',
    down: 'M14 4C8 12 18 18 12 26L8 36',
  }
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" style={{ width: '40px', height: '40px' }}>
      <path
        d={paths[direction]}
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.5"
      />
      {direction === 'right' && (
        <path d="M32 6L38 9L33 13" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
      )}
      {direction === 'left' && (
        <path d="M8 6L2 9L7 13" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
      )}
      {direction === 'down' && (
        <path d="M6 32L9 38L13 33" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
      )}
    </svg>
  )
}

interface DoodleCrossProps {
  className?: string
  color?: string
  size?: string
}

export function DoodleCross({ className = '', color = 'currentColor', size = '20px' }: DoodleCrossProps) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" style={{ width: size, height: size }}>
      <path d="M5 5L15 15" stroke={color} strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
      <path d="M15 5L5 15" stroke={color} strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
    </svg>
  )
}

interface DoodleHeartProps {
  className?: string
  color?: string
  size?: string
}

export function DoodleHeart({ className = '', color = 'currentColor', size = '28px' }: DoodleHeartProps) {
  return (
    <svg className={className} viewBox="0 0 30 28" fill="none" style={{ width: size, height: size }}>
      <path
        d="M15 25C15 25 3 17 3 9C3 4 7 1 11 3C13 4 14.5 5.5 15 7C15.5 5.5 17 4 19 3C23 1 27 4 27 9C27 17 15 25 15 25Z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.5"
      />
    </svg>
  )
}

export function HandwrittenText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`font-[family-name:var(--font-caveat)] ${className}`}>
      {children}
    </span>
  )
}

export function HandwrittenHeading({ children, className = '', as: Tag = 'h2' }: { children: React.ReactNode; className?: string; as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' }) {
  return (
    <Tag className={`font-[family-name:var(--font-caveat)] ${className}`}>
      {children}
    </Tag>
  )
}

// Floating doodle decoration that animates subtly
export function FloatingDoodle({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={`pointer-events-none absolute ${className}`}
      animate={{ y: [0, -6, 0], rotate: [0, 2, -2, 0] }}
      transition={{ duration: 4 + delay, repeat: Infinity, ease: 'easeInOut' }}
    >
      {children}
    </motion.div>
  )
}

// Wavy text underline component - positions a wavy line right under text
export function WavyUnderline({ className = '', color = '#f97316' }: { className?: string; color?: string }) {
  return (
    <span className={`relative inline-block ${className}`}>
      <svg
        className="absolute -bottom-1 left-0 w-full"
        viewBox="0 0 200 12"
        fill="none"
        preserveAspectRatio="none"
        style={{ height: '10px' }}
      >
        <path
          d="M2 8C15 3 30 10 50 6C70 2 85 10 105 7C125 4 140 11 160 6C175 3 190 9 198 5"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.7"
        />
      </svg>
    </span>
  )
}