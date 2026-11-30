import { ComponentPropsWithoutRef, forwardRef } from 'react'

type StatusTone = 'success' | 'error' | 'neutral' | 'warning' | 'info'

const StatusPill = forwardRef<
    HTMLSpanElement,
    Omit<ComponentPropsWithoutRef<'span'>, 'className'> & { tone: StatusTone }
>(({ tone, children, ...props }, ref) => (
    <span {...props} ref={ref} className={`status-pill status-pill-${tone}`}>
        {tone === 'success' && (
            <span className="status-pill-dot" aria-hidden="true" />
        )}
        {children}
    </span>
))

export default StatusPill
