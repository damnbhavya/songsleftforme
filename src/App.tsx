import { lazy, Suspense } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import TwinklingSparkles from './components/TwinklingSparkles'
import NavBar from './components/NavBar'
import { PageSkeleton } from './components/Skeletons'

// lazy-load pages so the initial bundle stays small
const Home = lazy(() => import('./pages/Home'))
const Create = lazy(() => import('./pages/Create'))
const About = lazy(() => import('./pages/About'))

export default function App() {
  const { pathname } = useLocation()

  return (
    <>
      <TwinklingSparkles />
      <NavBar />
      <Suspense fallback={<PageSkeleton path={pathname} />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/create" element={<Create />} />
          <Route path="/about" element={<About />} />
        </Routes>
      </Suspense>
    </>
  )
}
