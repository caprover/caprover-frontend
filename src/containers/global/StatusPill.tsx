import { Tag } from 'antd'
import classNames from 'classnames'
import { ComponentPropsWithoutRef, forwardRef, useContext } from 'react'
import CapRoverThemeContext from '../../contexts/CapRoverThemeContext'

const tagColors = {
    success: 'success',
    error: 'error',
    neutral: 'default',
    warning: 'warning',
    info: 'processing',
} as const

type StatusTone = keyof typeof tagColors

const semanticTokens = {
    success: ['colorSuccessBg', 'colorSuccessText'],
    error: ['colorErrorBg', 'colorErrorText'],
    warning: ['colorWarningBg', 'colorWarningText'],
    info: ['colorInfoBg', 'colorInfoText'],
} as const

const StatusPill = forwardRef<
    HTMLSpanElement,
    Omit<ComponentPropsWithoutRef<'span'>, 'className'> & { tone: StatusTone }
>(({ tone, children, ...props }, ref) => {
    const { configuredTokens } = useContext(CapRoverThemeContext)
    const tokens = tone === 'neutral' ? undefined : semanticTokens[tone]
    const hasConfiguredPair =
        tokens && configuredTokens?.[tokens[0]] && configuredTokens[tokens[1]]

    return (
        <Tag
            {...props}
            ref={ref}
            color={tagColors[tone]}
            bordered={false}
            className={classNames('status-pill', `status-pill-${tone}`, {
                'status-pill-theme-pair': hasConfiguredPair,
            })}
        >
            {tone === 'success' && (
                <span className="status-pill-dot" aria-hidden="true" />
            )}
            {children}
        </Tag>
    )
})

export default StatusPill
