import { fireEvent, render, screen, cleanup } from '@testing-library/react'

jest.mock('../utils/Language', () => ({
    isLanguageEnabled: false,
    languagesOptions: [],
    localize: (_key: string, message: string) => message,
    getCurrentLanguageOption: () => ({
        value: 'en-US',
        rtl: false,
        antdLocale: {},
        messages: {},
    }),
    setCurrentLanguageOption: jest.fn(),
}))

import { MemoryRouter, Route } from 'react-router'
import ApiManager from '../api/ApiManager'
import Login, {
    LOCAL_STORAGE,
    NO_SESSION,
    NormalLoginForm,
    SESSION_STORAGE,
} from './Login'
import StorageHelper, { REMEMBER_ME_OPTION } from '../utils/StorageHelper'

const getRadio = (option: number): HTMLInputElement => {
    const radio = document.querySelector(
        `input[type="radio"][value="${option}"]`
    )
    if (!radio) throw new Error(`Radio option ${option} was not rendered`)
    return radio as HTMLInputElement
}

const openRememberMePanel = () => {
    fireEvent.click(screen.getByText('Remember Me'))
}

const renderLoginForm = (onLoginRequested = jest.fn()) =>
    render(
        <NormalLoginForm hasOtp={false} onLoginRequested={onLoginRequested} />
    )

describe('Netdata authentication cookie', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const tokenWithExpiry = (expiry?: number) => {
        const payload = btoa(JSON.stringify({ exp: expiry })).replace(/=+$/, '')
        return `header.${payload}.signature`
    }
    const cookie = `captainCookieAuth=${tokenWithExpiry(exp)}`

    afterEach(() => {
        jest.restoreAllMocks()
        StorageHelper.clearAuthKeys()
        document.cookie = 'unrelated=; Path=/; Max-Age=0'
    })

    it('uses the cookie JWT expiry only for localStorage logins', () => {
        document.cookie = cookie
        const write = jest.spyOn(Document.prototype, 'cookie', 'set')
        StorageHelper.setAuthKeyInSessionStorage('session-token')
        expect(write).not.toHaveBeenCalled()

        StorageHelper.setAuthKeyInLocalStorage('local-token')
        expect(write).toHaveBeenCalledWith(
            expect.stringContaining(
                `${cookie}; Path=/; Expires=${new Date(exp * 1000).toUTCString()}`
            )
        )
    })

    it.each(['', 'header.!.signature', tokenWithExpiry(), tokenWithExpiry(0)])(
        'keeps the dashboard login when the cookie is missing, invalid or expired (%s)',
        (token) => {
            if (token) document.cookie = `captainCookieAuth=${token}`
            const write = jest.spyOn(Document.prototype, 'cookie', 'set')
            StorageHelper.setAuthKeyInLocalStorage('local-token')
            expect(StorageHelper.getAuthKeyFromStorage()).toBe('local-token')
            expect(write).not.toHaveBeenCalled()
        }
    )

    it('preserves Netdata on login redirect and unrelated cookies on logout', () => {
        document.cookie = 'unrelated=keep'
        document.cookie = cookie
        jest.spyOn(ApiManager, 'isLoggedIn').mockReturnValue(true)
        render(
            <MemoryRouter initialEntries={['/login']}>
                <Route path="/login" component={Login} />
            </MemoryRouter>
        )
        expect(document.cookie).toContain(cookie)

        ApiManager.clearAuthKeys()
        expect(document.cookie).toBe('unrelated=keep')
    })
})

describe('Remember Me login form', () => {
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
        window.localStorage.clear()
    })

    afterEach(() => {
        cleanup()
    })

    it.each([NO_SESSION, SESSION_STORAGE, LOCAL_STORAGE])(
        'persists option %i immediately when selected',
        (option) => {
            StorageHelper.setRememberMeOptionInLocalStorage(
                option === NO_SESSION ? SESSION_STORAGE : NO_SESSION
            )
            renderLoginForm()
            openRememberMePanel()

            fireEvent.click(getRadio(option))

            expect(StorageHelper.getRememberMeOptionFromLocalStorage()).toBe(
                option
            )
        }
    )

    it('restores the selected option after the form is remounted', () => {
        renderLoginForm()
        openRememberMePanel()
        fireEvent.click(getRadio(LOCAL_STORAGE))
        expect(getRadio(LOCAL_STORAGE).checked).toBe(true)

        cleanup()
        renderLoginForm()
        openRememberMePanel()

        expect(getRadio(LOCAL_STORAGE).checked).toBe(true)
        expect(getRadio(NO_SESSION).checked).toBe(false)
    })

    it.each([
        ['no stored option', undefined],
        ['malformed JSON', '{not-json'],
        ['unknown option', JSON.stringify(99)],
    ])('defaults to NO_SESSION for %s', (_description, storedValue) => {
        if (storedValue !== undefined) {
            window.localStorage.setItem(REMEMBER_ME_OPTION, storedValue)
        }

        renderLoginForm()
        openRememberMePanel()

        expect(getRadio(NO_SESSION).checked).toBe(true)
        expect(getRadio(SESSION_STORAGE).checked).toBe(false)
        expect(getRadio(LOCAL_STORAGE).checked).toBe(false)
    })

    it('submits the currently selected option to the callback', () => {
        const onLoginRequested = jest.fn()
        const { container } = renderLoginForm(onLoginRequested)
        openRememberMePanel()
        fireEvent.click(getRadio(SESSION_STORAGE))

        fireEvent.submit(container.querySelector('form') as HTMLFormElement)

        expect(onLoginRequested).toHaveBeenCalledTimes(1)
        expect(onLoginRequested.mock.calls[0][2]).toBe(SESSION_STORAGE)
    })
})
