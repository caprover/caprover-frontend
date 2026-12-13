import '@testing-library/jest-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryHistory } from 'history'
import { Router } from 'react-router-dom'
import Sidebar from './Sidebar'

jest.mock('../utils/Language', () => ({
    localize: (_key: string, fallback: string) => fallback,
    getCurrentLanguageOption: () => ({ rtl: false }),
}))
jest.mock('./global/LanguageSelector', () => () => <div>Language selector</div>)
jest.mock('./global/DarkModeSwitch', () => () => <button>Color mode</button>)

const renderSidebar = (
    isMobile = false,
    collapsed = false,
    showSetup = true
) => {
    const history = createMemoryHistory({
        initialEntries: ['/apps/details/api'],
    })
    const toggleSider = jest.fn()
    const onLogoutClicked = jest.fn()
    render(
        <Router history={history}>
            <Sidebar
                isMobile={isMobile}
                showSetup={showSetup}
                collapsed={collapsed}
                toggleSider={toggleSider}
                onLogoutClicked={onLogoutClicked}
                location={history.location}
            />
        </Router>
    )
    return { history, toggleSider, onLogoutClicked }
}

it('selects the active section on nested routes and keeps navigation direct', () => {
    const { history } = renderSidebar()
    expect(screen.getByRole('menuitem', { name: 'Apps' })).toHaveClass(
        'ant-menu-item-selected'
    )
    fireEvent.click(screen.getByRole('link', { name: 'Monitoring' }))
    expect(history.location.pathname).toBe('/monitoring')
})

it.each([false, true])(
    'lets the browser handle modified clicks (compact: %s)',
    (compact) => {
        const { history } = renderSidebar(false, compact)
        const link = screen.getByRole('link', { name: 'Monitoring' })
        expect(link).toHaveAttribute('href', '/monitoring')
        expect(fireEvent.click(link, { ctrlKey: true })).toBe(true)
        expect(history.location.pathname).toBe('/apps/details/api')
    }
)

it('keeps language selection accessible from the sidebar', async () => {
    renderSidebar()
    fireEvent.click(screen.getByRole('button', { name: 'Language' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent(
        'Language selector'
    )
})

it.each([false, true])(
    'keeps Logout directly accessible (compact: %s)',
    (compact) => {
        const { onLogoutClicked } = renderSidebar(false, compact)
        fireEvent.click(screen.getByRole('button', { name: 'Logout' }))
        expect(onLogoutClicked).toHaveBeenCalledTimes(1)
        expect(screen.queryByText('Administrator')).not.toBeInTheDocument()
    }
)

it('opens mobile navigation in a dismissible drawer', () => {
    const { toggleSider, history } = renderSidebar(true)
    expect(screen.getByRole('dialog')).toHaveTextContent('Navigation')
    fireEvent.click(screen.getByRole('link', { name: 'Settings' }))
    expect(history.location.pathname).toBe('/settings')
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(toggleSider).toHaveBeenCalledTimes(1)
})

it.each([false, true])(
    'uses Administration and Infrastructure while retaining the cluster route (mobile: %s)',
    (isMobile) => {
        const { history } = renderSidebar(isMobile)
        expect(screen.getByText('Administration')).toBeInTheDocument()
        fireEvent.click(screen.getByRole('link', { name: 'Infrastructure' }))
        expect(history.location.pathname).toBe('/cluster')
    }
)

it.each([false, true])(
    'shows Overview first after Setup is hidden (mobile: %s)',
    (isMobile) => {
        renderSidebar(isMobile, false, false)
        expect(
            screen.queryByRole('menuitem', { name: 'Setup' })
        ).not.toBeInTheDocument()
        expect(screen.getAllByRole('menuitem')[0]).toHaveTextContent('Overview')
    }
)

it('keeps Overview and administration accessible during setup', () => {
    renderSidebar()
    expect(screen.getAllByRole('menuitem')[0]).toHaveTextContent('Setup')
    expect(
        screen.getByRole('menuitem', { name: 'Overview' })
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument()
})
