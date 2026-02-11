import { useState, useRef, useCallback, useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Float, Text, RoundedBox, Sky } from '@react-three/drei'
import * as THREE from 'three'

// Game states
type GameState = 'idle' | 'charging' | 'flipping' | 'landed' | 'failed'

interface GameStats {
  score: number
  streak: number
  bestStreak: number
  attempts: number
}

// Water Bottle Component with physics
function Bottle({
  gameState,
  flipPower,
  onLand,
  onFail,
  resetPosition
}: {
  gameState: GameState
  flipPower: number
  onLand: () => void
  onFail: () => void
  resetPosition: boolean
}) {
  const bottleRef = useRef<THREE.Group>(null!)
  const velocityRef = useRef(new THREE.Vector3(0, 0, 0))
  const angularVelocityRef = useRef(0)
  const rotationRef = useRef(0)
  const positionRef = useRef(new THREE.Vector3(0, 1.5, 0))
  const hasLandedRef = useRef(false)
  const landCheckDelayRef = useRef(0)

  // Reset when resetPosition changes
  useEffect(() => {
    if (resetPosition) {
      positionRef.current.set(0, 1.5, 0)
      rotationRef.current = 0
      velocityRef.current.set(0, 0, 0)
      angularVelocityRef.current = 0
      hasLandedRef.current = false
      landCheckDelayRef.current = 0
    }
  }, [resetPosition])

  // Start flip
  useEffect(() => {
    if (gameState === 'flipping') {
      const power = flipPower * 0.8 + 0.4
      velocityRef.current.set(
        (Math.random() - 0.5) * 0.3,
        power * 12,
        (Math.random() - 0.5) * 0.3
      )
      angularVelocityRef.current = power * 15 + Math.random() * 2
      hasLandedRef.current = false
      landCheckDelayRef.current = 0
    }
  }, [gameState, flipPower])

  useFrame((_, delta) => {
    if (!bottleRef.current) return

    if (gameState === 'flipping') {
      // Gravity
      velocityRef.current.y -= 25 * delta

      // Update position
      positionRef.current.add(velocityRef.current.clone().multiplyScalar(delta))

      // Update rotation
      rotationRef.current += angularVelocityRef.current * delta

      // Apply to mesh
      bottleRef.current.position.copy(positionRef.current)
      bottleRef.current.rotation.z = rotationRef.current

      landCheckDelayRef.current += delta

      // Ground collision
      if (positionRef.current.y <= 0.45 && landCheckDelayRef.current > 0.3) {
        if (!hasLandedRef.current) {
          hasLandedRef.current = true

          // Normalize rotation to 0-2PI
          const normalizedRot = ((rotationRef.current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)

          // Check if landed upright (within ~30 degrees of upright)
          const uprightTolerance = 0.5
          const isUpright = normalizedRot < uprightTolerance ||
                           normalizedRot > (Math.PI * 2 - uprightTolerance) ||
                           (Math.abs(normalizedRot - Math.PI * 2) < uprightTolerance)

          if (isUpright && Math.abs(velocityRef.current.y) < 8) {
            // Successful land!
            positionRef.current.y = 0.45
            rotationRef.current = 0
            velocityRef.current.set(0, 0, 0)
            angularVelocityRef.current = 0
            onLand()
          } else {
            onFail()
          }
        }
      }

      // Fell off table
      if (positionRef.current.y < -5) {
        onFail()
      }
    }

    // Idle bobbing
    if (gameState === 'idle' || gameState === 'charging') {
      bottleRef.current.position.y = 1.5 + Math.sin(Date.now() * 0.003) * 0.05
      bottleRef.current.rotation.z = 0
    }

    // Landed state
    if (gameState === 'landed') {
      bottleRef.current.position.y = 0.45
      bottleRef.current.rotation.z = 0
    }
  })

  return (
    <group ref={bottleRef} position={[0, 1.5, 0]}>
      {/* Bottle body */}
      <mesh castShadow>
        <cylinderGeometry args={[0.15, 0.18, 0.7, 16]} />
        <meshPhysicalMaterial
          color="#00d4ff"
          transparent
          opacity={0.7}
          roughness={0.1}
          metalness={0.1}
          transmission={0.5}
          thickness={0.5}
          envMapIntensity={1}
        />
      </mesh>

      {/* Bottle cap */}
      <mesh position={[0, 0.4, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.12, 0.1, 16]} />
        <meshStandardMaterial color="#ff3366" metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Water inside */}
      <mesh position={[0, -0.1, 0]}>
        <cylinderGeometry args={[0.13, 0.16, 0.4, 16]} />
        <meshPhysicalMaterial
          color="#00a8cc"
          transparent
          opacity={0.8}
          roughness={0}
          metalness={0}
        />
      </mesh>

      {/* Glow ring when charging */}
      {gameState === 'charging' && (
        <mesh position={[0, 0, 0]}>
          <torusGeometry args={[0.3, 0.02, 8, 32]} />
          <meshBasicMaterial color="#ff3366" transparent opacity={0.8} />
        </mesh>
      )}
    </group>
  )
}

// Table/Surface Component
function Surface() {
  return (
    <group position={[0, -0.1, 0]}>
      {/* Main table surface */}
      <RoundedBox args={[4, 0.2, 3]} radius={0.05} smoothness={4} receiveShadow castShadow>
        <meshStandardMaterial color="#1a1a2e" metalness={0.3} roughness={0.7} />
      </RoundedBox>

      {/* Neon edge glow */}
      <mesh position={[0, 0.11, 0]}>
        <boxGeometry args={[4.05, 0.02, 3.05]} />
        <meshBasicMaterial color="#ff3366" transparent opacity={0.3} />
      </mesh>

      {/* Grid pattern on table */}
      {Array.from({ length: 5 }).map((_, i) => (
        <mesh key={`h-${i}`} position={[0, 0.11, -1.2 + i * 0.6]}>
          <boxGeometry args={[3.8, 0.005, 0.01]} />
          <meshBasicMaterial color="#ff3366" transparent opacity={0.2} />
        </mesh>
      ))}
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={`v-${i}`} position={[-1.8 + i * 0.6, 0.11, 0]}>
          <boxGeometry args={[0.01, 0.005, 2.8]} />
          <meshBasicMaterial color="#ff3366" transparent opacity={0.2} />
        </mesh>
      ))}
    </group>
  )
}

// Ground grid
function Ground() {
  return (
    <group position={[0, -0.3, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#0a0a15" />
      </mesh>

      {/* Neon grid */}
      {Array.from({ length: 41 }).map((_, i) => (
        <mesh key={`gh-${i}`} position={[0, 0.001, -20 + i]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[40, 0.02]} />
          <meshBasicMaterial color="#ff3366" transparent opacity={0.1} />
        </mesh>
      ))}
      {Array.from({ length: 41 }).map((_, i) => (
        <mesh key={`gv-${i}`} position={[-20 + i, 0.001, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
          <planeGeometry args={[40, 0.02]} />
          <meshBasicMaterial color="#00d4ff" transparent opacity={0.1} />
        </mesh>
      ))}
    </group>
  )
}

// Success particles
function SuccessParticles({ show }: { show: boolean }) {
  const particlesRef = useRef<THREE.Points>(null!)
  const positionsRef = useRef<Float32Array | null>(null)
  const velocitiesRef = useRef<THREE.Vector3[]>([])

  useEffect(() => {
    if (show && particlesRef.current) {
      const count = 50
      const positions = new Float32Array(count * 3)
      velocitiesRef.current = []

      for (let i = 0; i < count; i++) {
        positions[i * 3] = 0
        positions[i * 3 + 1] = 0.5
        positions[i * 3 + 2] = 0
        velocitiesRef.current.push(new THREE.Vector3(
          (Math.random() - 0.5) * 8,
          Math.random() * 10 + 5,
          (Math.random() - 0.5) * 8
        ))
      }

      positionsRef.current = positions
      particlesRef.current.geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(positions, 3)
      )
    }
  }, [show])

  useFrame((_, delta) => {
    if (!show || !particlesRef.current || !positionsRef.current) return

    const positions = positionsRef.current
    for (let i = 0; i < velocitiesRef.current.length; i++) {
      velocitiesRef.current[i].y -= 20 * delta
      positions[i * 3] += velocitiesRef.current[i].x * delta
      positions[i * 3 + 1] += velocitiesRef.current[i].y * delta
      positions[i * 3 + 2] += velocitiesRef.current[i].z * delta
    }
    particlesRef.current.geometry.attributes.position.needsUpdate = true
  })

  if (!show) return null

  return (
    <points ref={particlesRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={50}
          array={new Float32Array(150)}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial size={0.15} color="#ffcc00" transparent opacity={0.8} />
    </points>
  )
}

// 3D Score Display
function ScoreDisplay({ score, streak }: { score: number; streak: number }) {
  return (
    <group position={[0, 3.5, -2]}>
      <Float speed={2} rotationIntensity={0.1} floatIntensity={0.3}>
        <Text
          font="https://fonts.gstatic.com/s/pressstart2p/v15/e3t4euO8T-267oIAQAu6jDQyK3nVivM.woff"
          fontSize={0.4}
          color="#ffcc00"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.02}
          outlineColor="#ff6600"
        >
          {`SCORE: ${score}`}
        </Text>
      </Float>
      {streak > 1 && (
        <Float speed={3} rotationIntensity={0.2} floatIntensity={0.5}>
          <Text
            position={[0, -0.5, 0]}
            font="https://fonts.gstatic.com/s/pressstart2p/v15/e3t4euO8T-267oIAQAu6jDQyK3nVivM.woff"
            fontSize={0.25}
            color="#ff3366"
            anchorX="center"
            anchorY="middle"
          >
            {`${streak}x STREAK!`}
          </Text>
        </Float>
      )}
    </group>
  )
}

// Main Scene
function Scene({
  gameState,
  flipPower,
  onLand,
  onFail,
  resetTrigger,
  stats
}: {
  gameState: GameState
  flipPower: number
  onLand: () => void
  onFail: () => void
  resetTrigger: number
  stats: GameStats
}) {
  return (
    <>
      <ambientLight intensity={0.3} />
      <directionalLight
        position={[5, 10, 5]}
        intensity={1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={50}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />
      <pointLight position={[-3, 3, 2]} intensity={0.5} color="#ff3366" />
      <pointLight position={[3, 3, -2]} intensity={0.5} color="#00d4ff" />

      <Bottle
        gameState={gameState}
        flipPower={flipPower}
        onLand={onLand}
        onFail={onFail}
        resetPosition={resetTrigger > 0}
      />
      <Surface />
      <Ground />
      <ScoreDisplay score={stats.score} streak={stats.streak} />
      <SuccessParticles show={gameState === 'landed'} />

      <ContactShadows
        position={[0, -0.19, 0]}
        opacity={0.6}
        scale={10}
        blur={2}
        far={4}
        color="#000033"
      />

      <Sky
        distance={450000}
        sunPosition={[0, -1, 0]}
        inclination={0}
        azimuth={0.25}
      />
      <fog attach="fog" args={['#0a0a1a', 10, 50]} />
    </>
  )
}

// Power meter UI
function PowerMeter({ power, isCharging }: { power: number; isCharging: boolean }) {
  return (
    <div className={`absolute left-1/2 -translate-x-1/2 bottom-32 md:bottom-40 transition-opacity duration-200 ${isCharging ? 'opacity-100' : 'opacity-0'}`}>
      <div className="w-48 md:w-64 h-4 md:h-6 bg-gray-900/80 rounded-full overflow-hidden border-2 border-pink-500/50 backdrop-blur-sm">
        <div
          className="h-full transition-all duration-75 rounded-full"
          style={{
            width: `${power * 100}%`,
            background: `linear-gradient(90deg, #00d4ff ${power * 30}%, #ff3366 ${power * 100}%)`
          }}
        />
      </div>
      <p className="text-center mt-2 text-pink-400 font-mono text-xs md:text-sm tracking-wider">
        HOLD TO CHARGE
      </p>
    </div>
  )
}

// Stats panel
function StatsPanel({ stats }: { stats: GameStats }) {
  return (
    <div className="absolute top-4 left-4 md:top-6 md:left-6 bg-gray-900/70 backdrop-blur-md rounded-xl p-3 md:p-4 border border-pink-500/30">
      <div className="space-y-1 md:space-y-2">
        <div className="flex items-center gap-2 md:gap-3">
          <span className="text-cyan-400 text-xs md:text-sm font-mono">ATTEMPTS</span>
          <span className="text-white font-bold text-sm md:text-lg font-mono">{stats.attempts}</span>
        </div>
        <div className="flex items-center gap-2 md:gap-3">
          <span className="text-pink-400 text-xs md:text-sm font-mono">BEST STREAK</span>
          <span className="text-yellow-400 font-bold text-sm md:text-lg font-mono">{stats.bestStreak}</span>
        </div>
      </div>
    </div>
  )
}

// Instructions
function Instructions({ gameState }: { gameState: GameState }) {
  const getMessage = () => {
    switch (gameState) {
      case 'idle':
        return 'CLICK & HOLD TO FLIP'
      case 'charging':
        return 'RELEASE TO FLIP!'
      case 'flipping':
        return '...'
      case 'landed':
        return 'PERFECT! CLICK TO CONTINUE'
      case 'failed':
        return 'MISSED! CLICK TO RETRY'
      default:
        return ''
    }
  }

  return (
    <div className="absolute left-1/2 -translate-x-1/2 bottom-8 md:bottom-12 text-center">
      <p className={`font-mono text-sm md:text-lg tracking-widest transition-colors duration-300 px-4 ${
        gameState === 'landed' ? 'text-yellow-400' :
        gameState === 'failed' ? 'text-red-400' :
        'text-cyan-400'
      }`}>
        {getMessage()}
      </p>
    </div>
  )
}

// Main App
export default function App() {
  const [gameState, setGameState] = useState<GameState>('idle')
  const [flipPower, setFlipPower] = useState(0)
  const [resetTrigger, setResetTrigger] = useState(0)
  const [stats, setStats] = useState<GameStats>({
    score: 0,
    streak: 0,
    bestStreak: 0,
    attempts: 0
  })
  const chargeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const chargeDirectionRef = useRef(1)

  const startCharging = useCallback(() => {
    if (gameState !== 'idle' && gameState !== 'landed' && gameState !== 'failed') return

    if (gameState === 'landed' || gameState === 'failed') {
      setResetTrigger(prev => prev + 1)
    }

    setGameState('charging')
    setFlipPower(0)
    chargeDirectionRef.current = 1

    chargeIntervalRef.current = setInterval(() => {
      setFlipPower(prev => {
        const newPower = prev + chargeDirectionRef.current * 0.03
        if (newPower >= 1) {
          chargeDirectionRef.current = -1
          return 1
        }
        if (newPower <= 0) {
          chargeDirectionRef.current = 1
          return 0
        }
        return newPower
      })
    }, 30)
  }, [gameState])

  const releaseFlip = useCallback(() => {
    if (gameState !== 'charging') return

    if (chargeIntervalRef.current) {
      clearInterval(chargeIntervalRef.current)
      chargeIntervalRef.current = null
    }

    setStats(prev => ({ ...prev, attempts: prev.attempts + 1 }))
    setGameState('flipping')
  }, [gameState])

  const handleLand = useCallback(() => {
    setGameState('landed')
    setStats(prev => {
      const newStreak = prev.streak + 1
      return {
        ...prev,
        score: prev.score + 100 * newStreak,
        streak: newStreak,
        bestStreak: Math.max(prev.bestStreak, newStreak)
      }
    })
  }, [])

  const handleFail = useCallback(() => {
    setGameState('failed')
    setStats(prev => ({
      ...prev,
      streak: 0
    }))
  }, [])

  // Handle mouse/touch events
  const handlePointerDown = useCallback(() => {
    startCharging()
  }, [startCharging])

  const handlePointerUp = useCallback(() => {
    releaseFlip()
  }, [releaseFlip])

  return (
    <div
      className="w-screen h-screen bg-gray-950 overflow-hidden relative cursor-pointer select-none"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Animated background gradient */}
      <div className="absolute inset-0 opacity-30">
        <div className="absolute inset-0 bg-gradient-to-br from-pink-900/20 via-transparent to-cyan-900/20" />
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-pink-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      {/* 3D Canvas */}
      <Canvas
        shadows
        camera={{ position: [0, 4, 6], fov: 50 }}
        gl={{ antialias: true }}
        className="touch-none"
      >
        <Scene
          gameState={gameState}
          flipPower={flipPower}
          onLand={handleLand}
          onFail={handleFail}
          resetTrigger={resetTrigger}
          stats={stats}
        />
      </Canvas>

      {/* UI Overlay */}
      <StatsPanel stats={stats} />
      <PowerMeter power={flipPower} isCharging={gameState === 'charging'} />
      <Instructions gameState={gameState} />

      {/* Title */}
      <div className="absolute top-4 right-4 md:top-6 md:right-6 text-right">
        <h1 className="text-2xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 via-yellow-400 to-cyan-400" style={{ fontFamily: "'Press Start 2P', cursive" }}>
          FLIP
        </h1>
        <p className="text-pink-400/60 text-xs md:text-sm font-mono tracking-wider mt-1">THE BOTTLE</p>
      </div>

      {/* Footer */}
      <footer className="absolute bottom-2 left-1/2 -translate-x-1/2 text-gray-500/50 text-xs font-mono tracking-wide">
        Requested by @OxPaulius · Built by @clonkbot
      </footer>
    </div>
  )
}
