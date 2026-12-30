import { lazy, Suspense, useCallback, useState } from 'react'
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import TwinklingSparkles from './components/TwinklingSparkles'
import NavBar from './components/NavBar'
import SuccessWall from './components/SuccessWall'
import { PageSkeleton } from './components/Skeletons'

// lazy-load pages so the initial bundle stays small
const Home = lazy(() => import('./pages/Home'))
const Create = lazy(() => import('./pages/Create'))
const About = lazy(() => import('./pages/About'))

export default function App() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [wallPhase, setWallPhase] = useState<'idle' | 'hold' | 'exit'>('idle')
  const [lastPathname, setLastPathname] = useState(pathname)

  const handleSubmitted = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setWallPhase('hold')
    navigate('/', { replace: true })
  }, [navigate])

  const handleStartExit = useCallback(() => {
    setWallPhase((phase) => (phase === 'hold' ? 'exit' : phase))
  }, [])

  const handleExited = useCallback(() => {
    setWallPhase('idle')
  }, [])

  if (pathname !== lastPathname) {
    setLastPathname(pathname)
    // dismiss overlay only if the user navigates away from home mid-celebration
    if (wallPhase !== 'idle' && lastPathname === '/' && pathname !== '/') {
      setWallPhase('idle')
    }
  }

  const routes = (
    <Suspense fallback={<PageSkeleton path={pathname} />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/create" element={<Create onSubmitted={handleSubmitted} />} />
        <Route path="/about" element={<About />} />
      </Routes>
    </Suspense>
  )

  return (
    <>
      <TwinklingSparkles />
      <NavBar />
      {wallPhase !== 'idle' ? (
        <div className="h-[100svh] overflow-hidden">
          <div className={wallPhase === 'exit' ? 'wall-home-enter min-h-[100svh]' : ''}>
            {routes}
          </div>
        </div>
      ) : (
        routes
      )}
      {wallPhase !== 'idle' && (
        <SuccessWall
          exiting={wallPhase === 'exit'}
          onStartExit={handleStartExit}
          onExited={handleExited}
        />
      )}
    </>
  )
}
