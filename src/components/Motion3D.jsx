import { useEffect, useRef, useState } from 'react';

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Scroll-triggered 3D depth entrance using IntersectionObserver.
 * Falls back cleanly if IntersectionObserver is unavailable or reduced motion is enabled.
 */
export function ScrollReveal3D({ children, className = '', delayMs = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => prefersReducedMotion());

  useEffect(() => {
    if (visible) return undefined;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${delayMs}ms`,
        transform: visible
          ? 'perspective(1100px) translate3d(0, 0, 0) rotateX(0deg)'
          : 'perspective(1100px) translate3d(0, 22px, -18px) rotateX(5deg)',
        opacity: visible ? 1 : 0,
      }}
      className={`transition-all duration-500 ease-out will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Precision pointer-tracked 3D tilt container (±3.5deg max) for key interactive cards.
 * Automatically stays flat on touch/small screens or when reduced motion is enabled.
 */
export function TiltCard({ children, className = '', maxTilt = 3.5 }) {
  const cardRef = useRef(null);
  const [style, setStyle] = useState({
    transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)',
    glowX: 50,
    glowY: 50,
    active: false,
  });

  const handleMouseMove = (e) => {
    if (prefersReducedMotion()) return;
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * (maxTilt * 2);
    const rotateX = (0.5 - py) * (maxTilt * 2);

    setStyle({
      transform: `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(6px)`,
      glowX: Math.round(px * 100),
      glowY: Math.round(py * 100),
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setStyle({
      transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)',
      glowX: 50,
      glowY: 50,
      active: false,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: style.transform,
        transformStyle: 'preserve-3d',
      }}
      className={`relative transition-transform duration-200 ease-out ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-lg transition-opacity duration-200"
        style={{
          opacity: style.active ? 1 : 0,
          background: `radial-gradient(circle at ${style.glowX}% ${style.glowY}%, rgba(79, 70, 229, 0.08), transparent 60%)`,
        }}
      />
      {children}
    </div>
  );
}
