describe('App Details workspace', () => {
    it('keeps the heading and tab bar in place for tall and short panels', () => {
        const appName = 'web'
        const responses: Record<string, object> = {
            '/user/apps/appDefinitions': {
                appDefinitions: [{ appName, instanceCount: 1, versions: [] }],
                rootDomain: 'example.com',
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
        cy.viewport(1440, 900)
        cy.visit(`/#/apps/details/${appName}`, {
            onBeforeLoad: (win) => {
                win.localStorage.setItem('CAPROVER_AUTH_KEY', 'test-token')
                win.localStorage.setItem('CAPROVER_LANGUAGE', 'en-US')
            },
        })

        cy.get('.app-details-heading').should('contain', appName)
        cy.document().then((doc) => doc.fonts.ready)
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
})
