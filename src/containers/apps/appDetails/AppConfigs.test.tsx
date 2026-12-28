import '@testing-library/jest-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryHistory } from 'history'
import ApiManager from '../../../api/ApiManager'
import { IAppDef, IAppEnvVar } from '../AppDefinition'
import AppConfigs, { AppConfigsProps } from './AppConfigs'

jest.mock('../../../utils/Language', () => ({
    localize: (_key: string, fallback: string) => fallback,
}))

const app: IAppDef = {
    appName: 'test-app',
    deployedVersion: 0,
    notExposeAsWebApp: false,
    hasPersistentData: false,
    hasDefaultSubDomainSsl: true,
    containerHttpPort: 80,
    captainDefinitionRelativeFilePath: './captain-definition',
    forceSsl: false,
    websocketSupport: false,
    instanceCount: 1,
    networks: [],
    customDomain: [],
    ports: [],
    volumes: [],
    envVars: [],
    versions: [],
}

function tabProps(envVars: IAppEnvVar[]): AppConfigsProps {
    return {
        history: createMemoryHistory(),
        apiManager: new ApiManager(),
        updateApiData: jest.fn(),
        onUpdateConfigAndSave: jest.fn().mockResolvedValue(true),
        reFetchData: jest.fn(),
        setLoading: jest.fn(),
        isMobile: false,
        volumeUsageIndex: {},
        apiData: {
            appDefinition: { ...app, envVars },
            rootDomain: 'example.com',
            captainSubDomain: 'captain',
            defaultNginxConfig: '',
            projects: [],
            goAccessInfo: {
                isEnabled: false,
                data: { rotationFrequencyCron: '' },
            },
        },
    }
}

function bulkEdit(envVars: IAppEnvVar[], edit: (bulkVals: string) => string) {
    const props = tabProps(envVars)
    render(<AppConfigs {...props} />)

    fireEvent.click(screen.getAllByRole('switch')[0])
    const bulkInput = screen.getByPlaceholderText(
        /key1=value1/
    ) as HTMLTextAreaElement
    fireEvent.change(bulkInput, { target: { value: edit(bulkInput.value) } })

    const updateApiData = props.updateApiData as jest.Mock
    const calls = updateApiData.mock.calls
    return calls[calls.length - 1][0].appDefinition.envVars as IAppEnvVar[]
}

function itFailing(name: string, fn: () => void) {
    it(name, () => {
        expect(fn).toThrow()
    })
}

beforeAll(() => {
    Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        value: (query: string) => ({
            matches: false,
            media: query,
            addListener: jest.fn(),
            removeListener: jest.fn(),
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
        }),
    })
})

describe('env vars bulk edit', () => {
    itFailing('keeps a quote that only starts the value', () => {
        expect(
            bulkEdit([], () => "FRAME_SRC='self' https://example.com")
        ).toEqual([{ key: 'FRAME_SRC', value: "'self' https://example.com" }])
    })

    itFailing('keeps a quote that only ends the value', () => {
        expect(
            bulkEdit([], () => "FRAME_SRC=https://example.com 'self'")
        ).toEqual([{ key: 'FRAME_SRC', value: "https://example.com 'self'" }])
    })

    itFailing(
        'keeps different quotes at the start and at the end of the value',
        () => {
            expect(
                bulkEdit([], () => `SCRIPT_SRC='self' "https://example.com"`)
            ).toEqual([
                { key: 'SCRIPT_SRC', value: `'self' "https://example.com"` },
            ])
        }
    )

    it('removes a pair of single quotes wrapping the whole value', () => {
        expect(bulkEdit([], () => "GREETING='hello world'")).toEqual([
            { key: 'GREETING', value: 'hello world' },
        ])
    })

    it('removes a pair of double quotes wrapping the whole value', () => {
        expect(bulkEdit([], () => 'GREETING="hello world"')).toEqual([
            { key: 'GREETING', value: 'hello world' },
        ])
    })

    it('expands newlines in a double quoted value', () => {
        expect(bulkEdit([], () => 'LINES="one\\ntwo"')).toEqual([
            { key: 'LINES', value: 'one\ntwo' },
        ])
    })

    itFailing(
        'preserves existing values when another variable is added',
        () => {
            const envVars: IAppEnvVar[] = [
                { key: 'STARTS', value: "'self' https://example.com" },
                { key: 'ENDS', value: "https://example.com 'self'" },
                { key: 'SINGLE', value: "'self'" },
                { key: 'DOUBLE', value: '"quoted"' },
                { key: 'LINES', value: 'one\ntwo' },
                { key: 'PLAIN', value: 'value' },
            ]

            expect(
                bulkEdit(envVars, (bulkVals) => `${bulkVals}\nNEW=1`)
            ).toEqual([...envVars, { key: 'NEW', value: '1' }])
        }
    )
})
