import { useEffect, useRef } from 'react'
import { shouldAnimate } from '@shared/ui/effects'
import { prefersReducedMotion, readEffectsEnabled } from '../lib/preferences'

export type CelebrationKind = 'burst' | 'sparkle'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  rotation: number
  spin: number
  life: number
  shape: 'rect' | 'circle'
}

const COLORS = ['#2f6f6a', '#4aa39c', '#d4a017', '#2f7d57', '#f4f1ea', '#c9842a']

let triggerImpl: ((kind: CelebrationKind) => void) | null = null

export function triggerCelebration(kind: CelebrationKind = 'burst'): void {
  if (!shouldAnimate(readEffectsEnabled(), prefersReducedMotion())) {
    return
  }
  triggerImpl?.(kind)
}

export function CelebrationEffect() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const frameRef = useRef<number>(0)
  const particlesRef = useRef<Particle[]>([])
  const startedAtRef = useRef(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }

    const resize = (): void => {
      const ratio = window.devicePixelRatio || 1
      canvas.width = Math.floor(window.innerWidth * ratio)
      canvas.height = Math.floor(window.innerHeight * ratio)
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      const context = canvas.getContext('2d')
      context?.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    resize()
    window.addEventListener('resize', resize)

    const tick = (now: number): void => {
      const context = canvas.getContext('2d')
      if (!context) {
        return
      }
      const elapsed = now - startedAtRef.current
      context.clearRect(0, 0, window.innerWidth, window.innerHeight)
      particlesRef.current = particlesRef.current.filter((particle) => particle.life > 0)
      for (const particle of particlesRef.current) {
        particle.x += particle.vx
        particle.y += particle.vy
        particle.vy += 0.12
        particle.vx *= 0.992
        particle.rotation += particle.spin
        particle.life -= 0.018
        context.save()
        context.globalAlpha = Math.max(0, particle.life)
        context.translate(particle.x, particle.y)
        context.rotate(particle.rotation)
        context.fillStyle = particle.color
        if (particle.shape === 'circle') {
          context.beginPath()
          context.arc(0, 0, particle.size / 2, 0, Math.PI * 2)
          context.fill()
        } else {
          context.fillRect(-particle.size / 2, -particle.size / 3, particle.size, particle.size * 0.55)
        }
        context.restore()
      }
      if (particlesRef.current.length > 0 && elapsed < 1400) {
        frameRef.current = window.requestAnimationFrame(tick)
      } else {
        particlesRef.current = []
        context.clearRect(0, 0, window.innerWidth, window.innerHeight)
        frameRef.current = 0
      }
    }

    triggerImpl = (kind) => {
      particlesRef.current = spawnParticles(kind)
      startedAtRef.current = performance.now()
      if (!frameRef.current) {
        frameRef.current = window.requestAnimationFrame(tick)
      }
    }

    return () => {
      triggerImpl = null
      window.removeEventListener('resize', resize)
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current)
      }
    }
  }, [])

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-40" aria-hidden="true" />
}

function spawnParticles(kind: CelebrationKind): Particle[] {
  const count = kind === 'sparkle' ? 26 : 78
  const originX = window.innerWidth * (kind === 'sparkle' ? 0.62 : 0.7)
  const originY = window.innerHeight * (kind === 'sparkle' ? 0.22 : 0.3)
  return Array.from({ length: count }, (_, index) => {
    const angle = (-Math.PI / 2) + (Math.random() - 0.5) * (kind === 'sparkle' ? 1.4 : 2.2)
    const speed = (kind === 'sparkle' ? 3.2 : 5.4) + Math.random() * 3.4
    return {
      x: originX + (Math.random() - 0.5) * 24,
      y: originY + (Math.random() - 0.5) * 16,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: kind === 'sparkle' ? 3 + Math.random() * 3 : 5 + Math.random() * 5,
      color: COLORS[index % COLORS.length],
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.3,
      life: 1,
      shape: Math.random() > 0.45 ? 'rect' : 'circle'
    }
  })
}
