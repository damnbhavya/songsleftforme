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
  const [showingWall, setShowingWall] = useState(false)
  const [lastPathname, setLastPathname] = useState(pathname)

  const handleSubmitted = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setShowingWall(true)
    navigate('/', { replace: true, state: { highlightNewest: true } })
  }, [navigate])

  const handleExited = useCallback(() => {
    setShowingWall(false)
  }, [])

  if (pathname !== lastPathname) {
    setLastPathname(pathname)
    // dismiss overlay only if the user navigates away from home mid-celebration
    if (showingWall && lastPathname === '/' && pathname !== '/') {
      setShowingWall(false)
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
      {/* keep the same wrapper tree at all times so ending the transition never remounts Home */}
      <div className={showingWall ? 'h-[100svh] overflow-hidden' : undefined}>
        <div className={showingWall ? 'wall-home-enter min-h-[100svh]' : undefined}>
          {routes}
        </div>
      </div>
      {showingWall && <SuccessWall onExited={handleExited} />}
    </>
  )
}
