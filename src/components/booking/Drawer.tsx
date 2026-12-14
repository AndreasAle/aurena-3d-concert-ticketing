import { useEffect, type ReactNode } from 'react'
import { useApp } from '../../store/useApp'

/** Right drawer on desktop, bottom sheet on mobile. */
export function Drawer({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  const setPanel = useApp((s) => s.setPanel)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setPanel('none') } }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [setPanel])
  return (
    <div className="absolute inset-0 z-40 flex items-end justify-end sm:items-stretch" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-midnight/55" aria-label="Close panel" onClick={() => setPanel('none')} tabIndex={-1} />
      <div className={`panel fade-in relative flex max-h-[88dvh] w-full flex-col overflow-hidden safe-b sm:max-h-none sm:h-full ${wide ? 'sm:w-[min(920px,94vw)]' : 'sm:w-[420px]'}`}>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="text-sm font-bold tracking-[0.28em] text-white uppercase">{title}</h2>
          <button type="button" className="btn min-h-9 px-3" onClick={() => setPanel('none')} aria-label="Close">✕</button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-5">{children}</div>
      </div>
    </div>
  )
}
