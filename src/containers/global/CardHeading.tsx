import { LucideIcon } from 'lucide-react'
import { ReactNode } from 'react'

export default function CardHeading({
    icon: Icon,
    children,
}: {
    icon: LucideIcon
    children: ReactNode
}) {
    return (
        <div className="card-heading">
            <Icon
                size={16}
                strokeWidth={1.85}
                className="card-heading-icon"
                aria-hidden="true"
            />
            {children}
        </div>
    )
}
