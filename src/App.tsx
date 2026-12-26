import { HugeiconsIcon } from '@hugeicons/react'
import { Loading03Icon } from '@hugeicons/core-free-icons'
import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import TwinklingSparkles from './components/TwinklingSparkles'
import NavBar from './components/NavBar'

// lazy-load pages so the initial bundle stays small
const Home = lazy(() => import('./pages/Home'))
const Create = lazy(() => import('./pages/Create'))
const About = lazy(() => import('./pages/About'))

export default function App() {
  return (
    <>
      <TwinklingSparkles />
      <NavBar />
      <Suspense
        fallback={
          <div className="min-h-screen grid-bg flex items-center justify-center">
            <div className="flex items-center gap-3 text-fg/60 text-lg">
              <HugeiconsIcon icon={Loading03Icon} className="w-6 h-6 animate-spin" />
            </div>
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/create" element={<Create />} />
          <Route path="/about" element={<About />} />
        </Routes>
      </Suspense>
    </>
  )
}
