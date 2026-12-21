import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import Markdown from './Markdown'

// react-markdown is ESM-only and Jest cannot load it; render the link override with the given Markdown
jest.mock(
    'react-markdown',
    () =>
        ({
            children,
            components,
        }: {
            children: string
            components: { a: React.ElementType }
        }) => (
            <components.a href="https://hub.docker.com/tags">
                {children}
            </components.a>
        )
)

it('opens links in a new tab', () => {
    render(<Markdown>tags</Markdown>)
    const link = screen.getByRole('link', { name: 'tags' })
    expect(link).toHaveAttribute('href', 'https://hub.docker.com/tags')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
})
