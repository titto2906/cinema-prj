import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './HomeStage.css'

const OPEN_MS = 1250
const INTRO_KEY = 'cinema-star:intro-seen:v1'
let introSeenInMemory = false

function introWasSeen() {
  if (introSeenInMemory) return true
  try {
    return window.sessionStorage.getItem(INTRO_KEY) === '1'
  } catch {
    return false
  }
}

function rememberIntro() {
  introSeenInMemory = true
  try {
    window.sessionStorage.setItem(INTRO_KEY, '1')
  } catch {
    // The in-memory flag still prevents repeats during SPA navigation.
  }
}

export default function HomeStage({ catalogRef }) {
  const [phase, setPhase] = useState(() => introWasSeen() ? 'open' : 'closed')
  const visible = phase !== 'open'
  const introButton = useRef(null)
  const heading = useRef(null)
  const timer = useRef(null)
  const openedHere = useRef(false)

  // Show the intro once per tab session, including across reloads.
  // The portal is outside #root, so the covered app can be made inert.
  useLayoutEffect(() => {
    if (!visible) return
    const root = document.getElementById('root')
    const html = document.documentElement
    const previousInert = root?.inert
    const previousOverflow = html.style.overflow
    const previousBodyOverflow = document.body.style.overflow

    if (root) root.inert = true
    html.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    introButton.current?.focus({ preventScroll: true })

    return () => {
      window.clearTimeout(timer.current)
      if (root) root.inert = previousInert
      html.style.overflow = previousOverflow
      document.body.style.overflow = previousBodyOverflow
    }
  }, [visible])

  useLayoutEffect(() => {
    if (phase === 'open' && openedHere.current) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      heading.current?.focus({ preventScroll: true })
    }
  }, [phase])

  function explore() {
    if (phase !== 'closed') return
    openedHere.current = true
    rememberIntro()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('open')
      return
    }
    setPhase('opening')
    timer.current = window.setTimeout(() => setPhase('open'), OPEN_MS)
  }

  function viewCatalog() {
    const target = catalogRef.current
    if (!target) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' })
    target.querySelector('button')?.focus({ preventScroll: true })
  }

  return (
    <>
      <header className="cinema-stage cinema-stage--open">
        <div className="cinema-stage-art" aria-hidden="true" />
        <div className="cinema-stage-copy">
          <p className="cinema-stage-name">CINEMA STAR</p>
          <div className="cinema-stage-ornament" aria-hidden="true"><span>◆</span></div>
          <h1 ref={heading} tabIndex={-1}>Danh mục phim điện ảnh</h1>
          <p className="cinema-stage-subtitle">Chọn bộ phim yêu thích, đặt ghế và tận hưởng điện ảnh.</p>
          <button type="button" className="cinema-stage-button" onClick={viewCatalog}>
            Xem danh mục <span aria-hidden="true">↓</span>
          </button>
        </div>
      </header>

      {visible && createPortal(
        <section
          className={`cinema-intro${phase === 'opening' ? ' cinema-intro--opening' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cinema-intro-title"
          aria-describedby="cinema-intro-poem"
        >
          <div className="cinema-intro-panel cinema-intro-panel--left" aria-hidden="true" />
          <div className="cinema-intro-panel cinema-intro-panel--right" aria-hidden="true" />
          <div className="cinema-intro-copy">
            <div className="cinema-intro-brand" id="cinema-intro-title">Cinema Star</div>
            <p className="cinema-intro-classico" lang="it">TEATRO CLASSICO</p>
            <div className="cinema-intro-divider" aria-hidden="true"><span>❦</span></div>
            <p className="cinema-intro-poem" id="cinema-intro-poem" lang="it">
              <span>La Notte, che tu vedi in sì dolci atti</span>
              <span>Dormir, fu da un Angelo scolpita</span>
              <span>In questo sasso, e perché dorme, ha vita:</span>
              <span>Destala, se nol credi, e parleratti.</span>
            </p>
            <p className="cinema-intro-attribution">— Giovanni Strozzi · XVI secolo —</p>
            <p className="cinema-intro-translation" lang="vi">
              <span>Nàng đang ngủ, nghĩa là nàng đang sống.</span>
              <span>Nếu chẳng tin, hãy đánh thức nàng — nàng sẽ cất lời.</span>
            </p>
            <div className="cinema-intro-divider cinema-intro-divider--small" aria-hidden="true"><span>◆</span></div>
            <button
              ref={introButton}
              type="button"
              className="cinema-intro-button"
              onClick={explore}
              disabled={phase === 'opening'}
            >
              Khám phá điện ảnh <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>,
        document.body
      )}
    </>
  )
}
