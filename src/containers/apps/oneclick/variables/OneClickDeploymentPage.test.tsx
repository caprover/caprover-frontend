import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { message } from 'antd'
import { MemoryRouter, Route, Switch } from 'react-router-dom'
import DockerComposeEntry from '../../compose/DockerComposeEntry'
import OneClickAppConfigPage from './OneClickAppConfigPage'
import OneClickDeploymentPage from './OneClickDeploymentPage'

jest.mock('react-markdown', () => () => <></>)
jest.mock('remark-gfm', () => ({}))
jest.mock('../../../../utils/Language', () => ({
    localize: (_key: string, message: string) => message,
}))

const mockGetTemplate = jest.fn()
const mockDeploy = jest.fn()
const mockValidationError = 'services.web.command must be a string or an array'
jest.mock('../../../../api/ApiManager', () => ({
    __esModule: true,
    default: class {
        getOneClickAppByName = mockGetTemplate
        getCaptainInfo = () => Promise.resolve({ rootDomain: 'example.com' })
        startOneClickAppDeploy = mockDeploy
        getOneClickAppDeployProgress = () =>
            Promise.resolve({ steps: [], error: mockValidationError })
        destroy() {}
    },
}))

beforeEach(() => {
    window.matchMedia = jest.fn().mockImplementation(() => ({
        matches: false,
        addListener: jest.fn(),
        removeListener: jest.fn(),
    }))
    mockDeploy.mockResolvedValue({ jobId: 'job-1' })
})

function renderRoute(path: string) {
    render(
        <MemoryRouter initialEntries={[path]}>
            <Switch>
                <Route
                    exact
                    path="/apps/oneclick/deployment"
                    component={OneClickDeploymentPage}
                />
                <Route
                    exact
                    path="/apps/oneclick/:appName"
                    component={OneClickAppConfigPage}
                />
            </Switch>
        </MemoryRouter>
    )
}

test('direct Compose preserves startup fields and displays backend errors', async () => {
    const services = {
        web: {
            entrypoint: ['/bin/sh', '-c'],
            command: 'echo "$HOME"\necho ok',
        },
        worker: { entrypoint: '/init', command: ['--name', '$$cap_name', ''] },
        empty: { entrypoint: '', command: [] },
        defaults: {
            entrypoint: JSON.parse('null'),
            command: JSON.parse('null'),
        },
        omitted: { image: 'example' },
    }
    const push = jest.fn()
    new DockerComposeEntry({ history: { push } } as any).deploy(
        { services },
        'project'
    )
    renderRoute(push.mock.calls[0][0])
    expect(mockDeploy).toHaveBeenCalledWith(
        expect.objectContaining({ captainVersion: 4, services }),
        [{ key: '$$cap_appname', value: 'project' }],
        'DOCKER_COMPOSE'
    )
    await screen.findByText(mockValidationError)
})

test.each([
    ['custom', 4],
    ['custom', 5],
    ['catalog', '4'],
    ['catalog', 5],
])(
    '%s preserves template version %s through deployment',
    async (source, captainVersion) => {
        const services = {
            web: { command: ['two words', ''], entrypoint: '/init' },
        }
        const template = {
            captainVersion,
            services,
            caproverOneClickApp: { instructions: { start: '', end: '' } },
        }
        const baseDomain = 'https://third-party.example/apps'
        const custom = source === 'custom'
        const templateName = custom ? 'TEMPLATE_ONE_CLICK' : 'PRIVATE'
        const query = new URLSearchParams({ templateName })
        if (custom) {
            query.set('oneClickAppStringifiedData', JSON.stringify(template))
        } else {
            query.set('baseDomain', baseDomain)
            mockGetTemplate.mockResolvedValue({ appTemplate: template })
        }
        renderRoute(
            '/apps/oneclick/' +
                (custom ? 'TEMPLATE_ONE_CLICK_APP' : 'web') +
                '?' +
                query
        )
        fireEvent.change(await screen.findByRole('textbox'), {
            target: { value: 'demo' },
        })
        fireEvent.click(screen.getByRole('button', { name: 'Deploy' }))
        if (!custom)
            expect(mockGetTemplate).toHaveBeenCalledWith('web', baseDomain)
        expect(mockDeploy).toHaveBeenCalledWith(
            expect.objectContaining({ captainVersion, services }),
            expect.arrayContaining([{ key: '$$cap_appname', value: 'demo' }]),
            templateName
        )
        await screen.findByText(mockValidationError)
    }
)

test('rejects newer custom templates before deployment', async () => {
    const error = jest.spyOn(message, 'error')
    const query = new URLSearchParams({
        templateName: 'TEMPLATE_ONE_CLICK',
        oneClickAppStringifiedData: JSON.stringify({ captainVersion: 6 }),
    })
    renderRoute('/apps/oneclick/TEMPLATE_ONE_CLICK_APP?' + query)
    await waitFor(() =>
        expect(error).toHaveBeenCalledWith(
            expect.stringContaining('Unsupported One-Click template version: 6')
        )
    )
    error.mockRestore()
    expect(mockDeploy).not.toHaveBeenCalled()
})
