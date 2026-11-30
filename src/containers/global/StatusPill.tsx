import { Tag } from 'antd'
import { ComponentPropsWithoutRef, forwardRef } from 'react'

const tagColors = {
    success: 'success',
    error: 'error',
    neutral: 'default',
    warning: 'warning',
    info: 'processing',
} as const

type StatusTone = keyof typeof tagColors

const StatusPill = forwardRef<
    HTMLSpanElement,
    Omit<ComponentPropsWithoutRef<'span'>, 'className'> & { tone: StatusTone }
>(({ tone, children, ...props }, ref) => (
    <Tag
        {...props}
        ref={ref}
        color={tagColors[tone]}
        bordered={false}
        className={`status-pill status-pill-${tone}`}
    >
        {tone === 'success' && (
            <span className="status-pill-dot" aria-hidden="true" />
        )}
        {children}
    </Tag>
))

export default StatusPill
