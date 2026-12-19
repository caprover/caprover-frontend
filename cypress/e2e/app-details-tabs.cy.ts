import type CapRoverTheme from '../../src/styles/theme/CapRoverTheme'

describe('App Details workspace', () => {
    function visitApp(
        width: number,
        theme?: CapRoverTheme,
        projectPath: string[] = []
    ) {
        const appName = 'web'
        const responses: Record<string, object> = {
            '/theme/current': { theme },
            '/user/apps/appDefinitions': {
                appDefinitions: [
                    {
                        appName,
                        projectId: projectPath[projectPath.length - 1],
                        instanceCount: 1,
                        versions: [],
                        hasPersistentData: true,
                        volumes: [
                            { containerPath: '/data', volumeName: 'web-data' },
                        ],
                    },
                ],
                rootDomain: 'example.com',
            },
            '/user/projects': {
                projects: projectPath.map((name, index) => ({
                    id: name,
                    name,
                    parentProjectId: projectPath[index - 1],
                    description: '',
                })),
            },
            '/user/apps/appData/web': {
                logs: { lines: [], firstLineNumber: 0 },
            },
            '/user/apps/appData/web/logs': { logs: '' },
            '/user/system/info': { forceSsl: true },
            '/user/system/diskusage': { nodes: [] },
        }
        cy.intercept('GET', '**/api/v2/**', (req) => {
            const path = new URL(req.url).pathname.replace('/api/v2', '')
            req.reply({ status: 100, data: responses[path] || {} })
        })
        cy.viewport(width, 900)
        cy.visit(`/#/apps/details/${appName}`, {
            onBeforeLoad: (win) => {
                win.localStorage.setItem('CAPROVER_AUTH_KEY', 'test-token')
                win.localStorage.setItem('CAPROVER_LANGUAGE', 'en-US')
            },
        })

        cy.get('.app-details-heading').should('contain', appName)
        cy.document().then((doc) => doc.fonts.ready)
    }

    it('keeps long breadcrumbs and the app menu clickable on mobile', () => {
        visitApp(390, undefined, [
            'production',
            'customer-management-platform',
            'notifications',
        ])

        const menu = '.app-details-heading .anticon-more'
        cy.get(menu).click()
        cy.contains('.ant-dropdown-menu-item', 'Edit').should('be.visible')
        cy.get(menu).click()
        cy.contains('.app-details-heading a', 'notifications').click()
        cy.contains('.apps-page h4', 'notifications').should('be.visible')
    })

    it('keeps the heading and tab bar in place for tall and short panels', () => {
        visitApp(1440)
        const tabGeometry = () =>
            cy
                .get('.app-details-heading, [role="tablist"]')
                .then(($elements) =>
                    $elements
                        .toArray()
                        .map((el) => el.getBoundingClientRect().toJSON())
                )
        tabGeometry().then((initial) => {
            for (const name of [
                'HTTP Settings',
                'App Configs',
                'Deployment',
                'Logs',
            ]) {
                cy.contains('[role="tab"]', name).click({
                    scrollBehavior: false,
                })
                cy.contains('[role="tab"]', name).should(
                    'have.attr',
                    'aria-selected',
                    'true'
                )
                cy.get('[role="tabpanel"]:visible .ant-card')
                    .first()
                    .should('be.visible')
                tabGeometry().should('deep.equal', initial)
            }
        })
    })

    it('honors custom Card surfaces and keeps volume controls inside the panel', () => {
        visitApp(820, {
            name: 'Ocean',
            content: `{
                token: { colorBgLayout: '#dde8e9', colorBgContainer: '#f8fafa', borderRadiusLG: 20, fontSize: 18 },
                components: { Card: { headerBg: '#bddde2', bodyPadding: 32 } }
            }`,
            headEmbed: `<style>
                html[data-caprover-theme="ocean"] { --caprover-surface-radius: 2px; --caprover-surface-shadow: 0 2px 6px teal; }
                .ant-card { box-shadow: 0 1px 4px navy; }
            </style>`,
        })
        cy.get('.workspace-layout').should(
            'have.css',
            'background-color',
            'rgb(221, 232, 233)'
        )
        cy.get(
            '.app-details-card > .ant-card-head, .app-details-card .ant-tabs-nav'
        ).each(($el) => {
            expect($el.css('background-color')).to.equal('rgb(189, 221, 226)')
        })
        cy.get('.http-settings.ant-card')
            .should('have.css', 'background-color', 'rgb(248, 250, 250)')
            .and('have.css', 'border-top-left-radius', '20px')
            .and('have.css', 'box-shadow', 'rgb(0, 0, 128) 0px 1px 4px 0px')
        cy.get('.app-details-actions').should(
            'have.css',
            'border-radius',
            '2px'
        )

        cy.contains('[role="tab"]', 'Deployment').click()
        cy.get(
            '.deployment-history-card, .deployment-history-card > .ant-card-head'
        ).each(($el) => {
            expect($el.css('border-top-left-radius')).to.equal('20px')
        })
        // Both long panels can retain this offset and the tabs are still visible.
        cy.get('#main-content-layout').scrollTo(0, 20)
        cy.contains('[role="tab"]', 'App Configs').click({
            scrollBehavior: false,
        })
        cy.get('#main-content-layout').should('have.prop', 'scrollTop', 20)
        for (const width of [390, 820, 992]) {
            cy.viewport(width, 900)
            for (const label of [
                'Set specific host path',
                'Let CapRover manage path',
            ]) {
                cy.contains('button', label)
                    .should(($button) => {
                        const column = $button
                            .parent()[0]
                            .getBoundingClientRect()
                        const button = $button[0].getBoundingClientRect()
                        expect(button.right).to.be.at.most(column.right)
                        expect($button[0].scrollWidth).to.be.at.most(
                            $button[0].clientWidth + 1
                        )
                    })
                    .click()
                cy.get(
                    label === 'Set specific host path'
                        ? 'input[placeholder="/host/path/exists"]'
                        : 'input[placeholder="some-name"]'
                )
                    .scrollIntoView()
                    .should('be.visible')
            }
        }
    })
})
