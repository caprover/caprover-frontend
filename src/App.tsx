import { configureStore } from '@reduxjs/toolkit'
import { App as AntdApp, ConfigProvider, theme, ThemeConfig } from 'antd'
import { useEffect, useState } from 'react'
import { Provider } from 'react-redux'
import { HashRouter, Route, Switch } from 'react-router-dom'
import CenteredSpinner from './containers/global/CenteredSpinner'
import Login from './containers/Login'
import PageRoot from './containers/PageRoot'
import CapRoverThemeContext from './contexts/CapRoverThemeContext'
import DarkModeContext from './contexts/DarkModeContext'
import LanguageContext from './contexts/LanguageContext'
import reducers from './redux/reducers'
import './styles/style.css'
import '@fontsource-variable/inter'
import createModernTheme from './styles/theme/ModernTheme'
import CapRoverTheme from './styles/theme/CapRoverTheme'
import ThemeParser from './styles/theme/ThemeParser'
import { ThemeProvider } from './styles/theme/ThemeProvider'
import CrashReporter from './utils/CrashReporter'
import { getCurrentLanguageOption } from './utils/Language'
import StorageHelper from './utils/StorageHelper'
import Toaster from './utils/Toaster'

CrashReporter.getInstance().init()

const store = configureStore({
    reducer: reducers,
})

const MainComponent = () => {
    return (
        <AntdApp className="full-screen">
            <HashRouter>
                <Switch>
                    <Route path="/login/" component={Login} />
                    <Route path="/" component={PageRoot} />
                </Switch>
            </HashRouter>
        </AntdApp>
    )
}

let themeState: undefined | 'LOADING' | 'LOADED' | 'TIMED_OUT' = undefined

function App() {
    const { defaultAlgorithm, darkAlgorithm } = theme

    const [isDarkMode, setIsDarkMode] = useState(
        StorageHelper.getDarkModeFromLocalStorage()
    )
    const [currTheme, setTheme] = useState(
        undefined as undefined | CapRoverTheme
    )
    const [refreshCounter, setRefreshCounter] = useState(0)
    const [currentLang, setCurrentLang] = useState(getCurrentLanguageOption())

    const modernTheme = createModernTheme(isDarkMode)

    useEffect(() => {
        document.documentElement.setAttribute(
            'data-caprover-theme',
            currTheme?.name.trim().toLowerCase().replace(/\s+/g, '-') ||
                'default'
        )
        const injectionElement = document.createElement('div')
        injectionElement.innerHTML = currTheme?.headEmbed || ''
        const nodes = Array.from(injectionElement.childNodes)
        nodes.forEach((node) => {
            document.head.appendChild(node)
        })

        return () => {
            nodes.forEach((node) => node.remove())
            document.documentElement.removeAttribute('data-caprover-theme')
        }
    }, [currTheme?.name, currTheme?.headEmbed])

    useEffect(() => {
        document.documentElement.setAttribute(
            'data-caprover-dark',
            isDarkMode ? 'true' : 'false'
        )
        return () => {
            document.documentElement.removeAttribute('data-caprover-dark')
        }
    }, [isDarkMode])

    const customTheme = currTheme
        ? ThemeParser.parseTheme(
              currTheme,
              isDarkMode,
              defaultAlgorithm,
              darkAlgorithm
          )
        : undefined

    const themeToUse: ThemeConfig = customTheme
        ? { ...customTheme, cssVar: { key: 'caprover' } }
        : {
              ...modernTheme,
              algorithm: isDarkMode ? darkAlgorithm : defaultAlgorithm,
          }

    if (!themeState) {
        themeState = 'LOADING'
        setTimeout(() => {
            if (themeState === 'LOADING') {
                themeState = 'TIMED_OUT'
                setRefreshCounter(refreshCounter + 1)
            }
        }, 600)
        ThemeProvider.getInstance()
            .getCurrentTheme()
            .then((t) => {
                setTheme(t.theme)
            })
            .catch(Toaster.createCatcher())
            .then(() => {
                themeState = 'LOADED'
                setRefreshCounter(refreshCounter + 1)
            })
    }

    return (
        <ConfigProvider
            direction={currentLang.rtl ? 'rtl' : 'ltr'}
            theme={themeToUse}
            locale={currentLang.antdLocale}
        >
            <LanguageContext.Provider
                value={{
                    currentLanguage: currentLang,
                    setCurrentLanguageOptionContext: (value) => {
                        setCurrentLang(value)
                    },
                }}
            >
                <DarkModeContext.Provider
                    value={{
                        isDarkMode,
                        setIsDarkMode: (value) => {
                            setIsDarkMode(value)
                            StorageHelper.setDarkModeInLocalStorage(value)
                        },
                    }}
                >
                    <CapRoverThemeContext.Provider
                        value={{
                            currentTheme: currTheme,
                            configuredTokens: themeToUse.token,
                            setCapRoverThemeContext: (value) => {
                                setTheme(value)
                            },
                        }}
                    >
                        <Provider store={store}>
                            {themeState === 'LOADING' ? (
                                <CenteredSpinner />
                            ) : (
                                <MainComponent />
                            )}
                        </Provider>
                    </CapRoverThemeContext.Provider>
                </DarkModeContext.Provider>
            </LanguageContext.Provider>
        </ConfigProvider>
    )
}

export default App
