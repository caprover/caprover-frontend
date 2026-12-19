import '@testing-library/jest-dom'
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react'
import { createMemoryHistory } from 'history'
import { Provider } from 'react-redux'
import { Route, Router } from 'react-router-dom'
import { createStore } from 'redux'
import ApiManager from '../../api/ApiManager'
import ProjectDefinition from '../../models/ProjectDefinition'
import Toaster from '../../utils/Toaster'
import { IAppDef } from './AppDefinition'
import Apps from './Apps'

jest.mock('../../utils/Language', () => ({
    localize: (_key: string, message: string) => message,
}))

jest.mock('../../api/ApiManager', () => ({
    __esModule: true,
    default: class {
        getAllApps() {
            return Promise.resolve()
        }
        getAllProjects() {
            return Promise.resolve()
        }
        getAppsRuntime() {
            return Promise.resolve({ apps: [] })
        }
        registerNewApp() {
            return Promise.resolve()
        }
        destroy() {}
    },
}))

const projects: ProjectDefinition[] = [
    { id: 'production', name: 'Production', description: '' },
]

const renderApps = async (
    availableProjects: ProjectDefinition[] = [],
    isMobile = false,
    appDefinitions: IAppDef[] = [],
    initialEntry = '/apps/'
) => {
    const history = createMemoryHistory({ initialEntries: [initialEntry] })
    const getAllApps = jest
        .spyOn(ApiManager.prototype, 'getAllApps')
        .mockResolvedValue({
            appDefinitions,
            defaultNginxConfig: '',
            rootDomain: 'example.com',
            captainSubDomain: 'captain',
        })
    const getAllProjects = jest
        .spyOn(ApiManager.prototype, 'getAllProjects')
        .mockResolvedValue({ projects: availableProjects })
    const registerNewApp = jest
        .spyOn(ApiManager.prototype, 'registerNewApp')
        .mockResolvedValue(undefined)
    const store = createStore(() => ({ globalReducer: { isMobile } }))
    render(
        <Provider store={store}>
            <Router history={history}>
                <Route path="/apps" component={Apps} />
            </Router>
        </Provider>
    )
    await screen.findByRole('button', { name: /Create App/ })
    return { api: { getAllApps, getAllProjects }, registerNewApp, history }
}

const openModal = async () => {
    fireEvent.click(screen.getByRole('button', { name: /Create App/ }))
    fireEvent.click(await screen.findByRole('menuitem', { name: /Empty App/ }))
    return screen.findByRole('dialog')
}

const clickCreateApp = (dialog: HTMLElement) => {
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create App' }))
}

// These integration tests render the full antd modal/tree/tooltip stack and
// query it by accessible role, which is slow on CI runners: the suite takes
// ~150s serially and individual tests exceed 15s while still progressing.
jest.setTimeout(60000)

beforeAll(() => {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string) => ({
            matches: false,
            media: query,
            onchange: undefined,
            addListener: jest.fn(),
            removeListener: jest.fn(),
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            dispatchEvent: jest.fn(),
        }),
    })
})

beforeEach(() => {
    jest.spyOn(Toaster, 'toastError').mockImplementation(() => undefined)
})

afterEach(() => jest.restoreAllMocks())

it.each([false, true])(
    'keeps creation accessible on a new installation (mobile: %s)',
    async (isMobile) => {
        await renderApps([], isMobile)
        expect(
            screen.getByText(
                'Create your first application using Create App above.'
            )
        ).toBeInTheDocument()
        const dialog = await openModal()
        expect(within(dialog).getByLabelText('Application Name')).toHaveValue(
            ''
        )
        expect(
            within(dialog).queryByText('Parent project')
        ).not.toBeInTheDocument()
        expect(within(dialog).getByRole('checkbox')).not.toBeChecked()
        expect(within(dialog).getByRole('link')).toHaveAttribute(
            'href',
            'https://caprover.com/docs/persistent-apps.html'
        )
    }
)

it.each([false, true])(
    'keeps project management accessible (mobile: %s)',
    async (isMobile) => {
        const { history } = await renderApps(projects, isMobile)
        if (isMobile) {
            fireEvent.click(screen.getByRole('button', { name: /Projects/ }))
            expect(await screen.findByRole('dialog')).toHaveTextContent(
                'Production'
            )
        } else {
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
            expect(screen.getByRole('tree')).toHaveTextContent('Production')
        }
        fireEvent.click(
            screen.getByRole('button', { name: 'Create a New Project' })
        )
        expect(history.location.pathname).toBe('/apps/projects/new')
    }
)

it('exposes persistent storage to assistive technology and keyboard focus', async () => {
    await renderApps(projects, false, [
        {
            appName: 'api',
            projectId: 'production',
            deployedVersion: 0,
            notExposeAsWebApp: false,
            hasPersistentData: true,
            hasDefaultSubDomainSsl: false,
            containerHttpPort: 3000,
            captainDefinitionRelativeFilePath: './captain-definition',
            forceSsl: false,
            websocketSupport: true,
            instanceCount: 1,
            networks: [],
            customDomain: [],
            ports: [],
            volumes: [],
            envVars: [],
            versions: [],
        },
    ])
    const storage = screen.getByRole('img', { name: 'Persistent Data' })
    expect(storage).toHaveAttribute('tabIndex', '0')
    fireEvent.focus(storage)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
        'Persistent Data'
    )
})

it('sorts apps by desired instances, then running instances', async () => {
    const resetSort = () => {
        delete window.localStorage.appsSortKey
        delete window.localStorage.appsSortOrder
    }
    resetSort()
    const app = (appName: string, instanceCount: number): IAppDef => ({
        appName,
        deployedVersion: 0,
        notExposeAsWebApp: true,
        hasPersistentData: false,
        hasDefaultSubDomainSsl: false,
        containerHttpPort: 80,
        captainDefinitionRelativeFilePath: './captain-definition',
        forceSsl: false,
        websocketSupport: true,
        instanceCount,
        networks: [],
        customDomain: [],
        ports: [],
        volumes: [],
        envVars: [],
        versions: [],
    })
    const runtime = (appName: string, desired: number, running?: number) => ({
        appName,
        status: 'running',
        desiredInstances: desired,
        runningInstances: running,
        currentTasks: [],
        latestFailure: undefined,
        error: undefined,
    })
    // db and cms have no runtime entry and wiki has no running count, so they count as fully running
    jest.spyOn(ApiManager.prototype, 'getAppsRuntime').mockResolvedValue({
        apps: [runtime('api', 2, 2), runtime('web', 2, 1), runtime('wiki', 2)],
    } as any)
    await renderApps([], false, [
        app('ftp', 0),
        app('api', 2),
        app('web', 2),
        app('db', 1),
        app('cms', 2),
        app('wiki', 2),
    ])
    await screen.findByText('1/2')
    const shownApps = () =>
        Array.from(document.querySelectorAll('.app-name-link')).map(
            (link) => link.textContent
        )
    expect(shownApps()).toEqual(['api', 'cms', 'db', 'ftp', 'web', 'wiki'])

    fireEvent.click(screen.getByText('Instances'))
    expect(shownApps()).toEqual(['api', 'cms', 'wiki', 'web', 'db', 'ftp'])
    expect(window.localStorage.appsSortKey).toBe('instanceCount')

    fireEvent.click(screen.getByText('Instances'))
    expect(shownApps()).toEqual(['ftp', 'db', 'web', 'api', 'cms', 'wiki'])
    resetSort()
})

it.each([
    ['One-Click App', '/apps/oneclick'],
    ['Docker Compose', '/apps/dockercompose'],
])('navigates immediately from %s', async (label, path) => {
    const { history, registerNewApp } = await renderApps()
    fireEvent.click(screen.getByRole('button', { name: /Create App/ }))
    expect(await screen.findAllByRole('menuitem')).toHaveLength(3)
    fireEvent.click(screen.getByRole('menuitem', { name: new RegExp(label) }))
    expect(history.location.pathname).toBe(path)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(registerNewApp).not.toHaveBeenCalled()
})

it('requires a name and preserves backend validation for other names', async () => {
    const { registerNewApp } = await renderApps()
    const dialog = await openModal()
    clickCreateApp(dialog)
    expect(
        await screen.findByText('Enter an application name.')
    ).toBeInTheDocument()
    expect(registerNewApp).not.toHaveBeenCalled()
    registerNewApp.mockRejectedValueOnce('Invalid app name')
    fireEvent.change(within(dialog).getByLabelText('Application Name'), {
        target: { value: 'INVALID NAME' },
    })
    clickCreateApp(dialog)
    await waitFor(() =>
        expect(Toaster.toastError).toHaveBeenCalledWith('Invalid app name')
    )
    expect(registerNewApp).toHaveBeenCalledWith('INVALID NAME', '', false, true)
    expect(within(dialog).getByLabelText('Application Name')).toHaveValue(
        'INVALID NAME'
    )
})

it('sends the default arguments, closes on success, and reloads the app list', async () => {
    const { api, registerNewApp } = await renderApps()
    const dialog = await openModal()
    fireEvent.change(within(dialog).getByLabelText('Application Name'), {
        target: { value: 'my-amazing-app' },
    })
    clickCreateApp(dialog)
    await waitFor(() =>
        expect(registerNewApp).toHaveBeenCalledWith(
            'my-amazing-app',
            '',
            false,
            true
        )
    )
    await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    )
    expect(api.getAllApps).toHaveBeenCalledTimes(2)
    expect(api.getAllProjects).toHaveBeenCalledTimes(2)
    expect(
        await screen.findByRole('button', { name: /Create App/ })
    ).toBeInTheDocument()
})

it('retains project and persistence on failure, blocks duplicate submits, and allows retry', async () => {
    const { registerNewApp } = await renderApps(projects)
    let rejectRequest: (error: string) => void = () => undefined
    registerNewApp.mockImplementationOnce(
        () =>
            new Promise((_resolve, reject) => {
                rejectRequest = reject
            })
    )
    const dialog = await openModal()
    expect(
        within(dialog).getByText('root <no parent project>')
    ).toBeInTheDocument()
    fireEvent.mouseDown(within(dialog).getByRole('combobox'))
    fireEvent.click(
        (await screen.findAllByText('Production')).find(
            (node) => node.className === 'ant-select-tree-title'
        ) as HTMLElement
    )
    fireEvent.change(within(dialog).getByLabelText('Application Name'), {
        target: { value: 'database' },
    })
    fireEvent.click(within(dialog).getByRole('checkbox'))
    clickCreateApp(dialog)
    await waitFor(() => expect(registerNewApp).toHaveBeenCalledTimes(1))
    expect(
        within(dialog).getByRole('button', { name: 'Cancel' })
    ).toBeDisabled()
    fireEvent.submit(dialog.querySelector('form') as HTMLFormElement)
    await act(async () => rejectRequest('Creation failed'))
    expect(registerNewApp).toHaveBeenCalledTimes(1)
    expect(Toaster.toastError).toHaveBeenCalledWith('Creation failed')
    expect(within(dialog).getByLabelText('Application Name')).toHaveValue(
        'database'
    )
    expect(within(dialog).getByRole('checkbox')).toBeChecked()
    clickCreateApp(dialog)
    await waitFor(() => expect(registerNewApp).toHaveBeenCalledTimes(2))
    expect(registerNewApp).toHaveBeenLastCalledWith(
        'database',
        'production',
        true,
        true
    )
})

it('resets the fields after canceling and reopening', async () => {
    const { registerNewApp } = await renderApps(projects)
    let dialog = await openModal()
    fireEvent.change(within(dialog).getByLabelText('Application Name'), {
        target: { value: 'discard-me' },
    })
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(registerNewApp).not.toHaveBeenCalled()
    await waitFor(() =>
        expect(screen.getByRole('button', { name: /Create App/ })).toHaveFocus()
    )
    dialog = await openModal()
    expect(within(dialog).getByLabelText('Application Name')).toHaveValue('')
    expect(within(dialog).getByRole('checkbox')).not.toBeChecked()
    expect(
        within(dialog).getByText('root <no parent project>')
    ).toBeInTheDocument()
})

it('shows the empty state with projects and no applications on mobile', async () => {
    await renderApps(projects, true)
    expect(
        screen.getByText(
            'Create your first application using Create App above.'
        )
    ).toBeInTheDocument()
    const dialog = await openModal()
    expect(within(dialog).getByText('Parent project')).toBeInTheDocument()
})

it('restores focus to Create App after closing with Escape', async () => {
    await renderApps()
    const createApp = screen.getByRole('button', { name: /Create App/ })
    const dialog = await openModal()
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape', keyCode: 27 })
    await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    )
    expect(createApp).toHaveFocus()
})

it.each([
    ['production', ['api']],
    ['unknown', ['api', 'api-docs']],
])('consumes only the project filter from the URL (%s)', async (id, shown) => {
    const app = (appName: string, projectId: string): IAppDef => ({
        appName,
        projectId,
        deployedVersion: 0,
        notExposeAsWebApp: true,
        hasPersistentData: false,
        hasDefaultSubDomainSsl: false,
        containerHttpPort: 80,
        captainDefinitionRelativeFilePath: './captain-definition',
        forceSsl: false,
        websocketSupport: true,
        instanceCount: 1,
        networks: [],
        customDomain: [],
        ports: [],
        volumes: [],
        envVars: [],
        versions: [],
    })
    const { history } = await renderApps(
        projects,
        false,
        [app('api', 'production'), app('api-docs', ''), app('blog', '')],
        `/apps?projectId=${id}&q=api`
    )
    try {
        const links = Array.from(document.querySelectorAll('.app-name-link'))
        expect(links.map((link) => link.textContent)).toEqual(shown)
        expect(history.location.search).toBe('?q=api')
    } finally {
        fireEvent.click(screen.getByText('All projects'))
    }
})
