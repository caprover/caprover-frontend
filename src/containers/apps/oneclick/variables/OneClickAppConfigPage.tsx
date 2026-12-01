import { Card, Col, Row } from 'antd'
import ReactMarkdown from 'react-markdown'
import { RouteComponentProps } from 'react-router'
import gfm from 'remark-gfm'
import { IOneClickTemplate } from '../../../../models/IOneClickAppModels'
import ErrorFactory from '../../../../utils/ErrorFactory'
import { localize } from '../../../../utils/Language'
import Toaster from '../../../../utils/Toaster'
import Utils from '../../../../utils/Utils'
import ApiComponent from '../../../global/ApiComponent'
import CenteredSpinner from '../../../global/CenteredSpinner'
import {
    DEPLOYMENT_QUERY_PARAM_APP_NAME,
    DEPLOYMENT_QUERY_PARAM_TEMPLATE,
    DEPLOYMENT_QUERY_PARAM_TEMPLATE_NAME,
    DEPLOYMENT_QUERY_PARAM_VALUES_ARRAY,
    ONE_CLICK_APP_NAME_VAR_NAME,
} from '../OneClickDeploymentConstants'
import {
    ONE_CLICK_APP_STRINGIFIED_KEY,
    TEMPLATE_ONE_CLICK_APP,
} from '../selector/OneClickAppSelector'
import OneClickVariablesSection from './OneClickVariablesSection'

export const ONE_CLICK_ROOT_DOMAIN_VAR_NAME = '$$cap_root_domain'

export default class OneClickAppConfigPage extends ApiComponent<
    RouteComponentProps<any>,
    {
        apiData: IOneClickTemplate | undefined
        rootDomain: string
    }
> {
    private isUnmount: boolean = false

    constructor(props: any) {
        super(props)
        this.state = {
            apiData: undefined,
            rootDomain: '',
        }
    }

    componentWillUnmount() {
        // @ts-ignore
        if (super.componentWillUnmount) super.componentWillUnmount()
        this.isUnmount = true
    }

    componentDidMount() {
        const self = this

        const appNameFromPath = this.props.match.params.appName
        const qs = new URLSearchParams(self.props.location.search)
        const baseDomainFromPath = qs.get('baseDomain')
        let promiseToFetchOneClick =
            appNameFromPath === TEMPLATE_ONE_CLICK_APP
                ? new Promise<any>(function (resolve) {
                      resolve(
                          JSON.parse(
                              qs.get(ONE_CLICK_APP_STRINGIFIED_KEY) as string
                          )
                      )
                  })
                : self.apiManager
                      .getOneClickAppByName(
                          appNameFromPath,
                          baseDomainFromPath as string
                      )
                      .then(function (data) {
                          return data.appTemplate
                      })

        let apiData: IOneClickTemplate

        promiseToFetchOneClick
            .then(function (data: IOneClickTemplate) {
                return JSON.parse(
                    Utils.replaceAllGenRandomForOneClickApp(
                        JSON.stringify(data)
                    )
                ) as IOneClickTemplate
            })
            .then(function (data: IOneClickTemplate) {
                if (!['4', '5', 4, 5].includes(data.captainVersion)) {
                    throw ErrorFactory.createError(
                        ErrorFactory.ILLEGAL_PARAMETER,
                        localize(
                            'one_click_app_selector.unsupported_template_version',
                            'Unsupported One-Click template version: {version}. This dashboard supports v4 and v5.'
                        ).replace('{version}', String(data.captainVersion))
                    )
                }

                data.caproverOneClickApp.variables =
                    data.caproverOneClickApp.variables || []
                // Adding app name to all one click apps
                data.caproverOneClickApp.variables.unshift({
                    id: ONE_CLICK_APP_NAME_VAR_NAME,
                    label: 'App Name',
                    description:
                        'This is your app name. Pick a name such as my-first-1-click-app',
                    validRegex: '/^([a-z0-9]+\\-)*[a-z0-9]+$/', // string version of /^([a-z0-9]+\-)*[a-z0-9]+$/
                })

                apiData = data

                return self.apiManager.getCaptainInfo()
            })
            .then(function (captainInfo) {
                self.setState({
                    apiData: apiData,
                    rootDomain: captainInfo.rootDomain,
                })
            })
            .catch(Toaster.createCatcher())
    }

    render() {
        const self = this
        const apiData = this.state.apiData
        const displayName =
            apiData && apiData.caproverOneClickApp.displayName
                ? apiData.caproverOneClickApp.displayName
                : self.props.match.params.appName[0].toUpperCase() +
                  self.props.match.params.appName.slice(1)

        if (!apiData) {
            return <CenteredSpinner />
        }

        return (
            <div>
                <Row justify="center">
                    <Col xs={{ span: 23 }} lg={{ span: 16 }}>
                        <Card title={`Setup your ${displayName}`}>
                            <h2>{displayName}</h2>
                            <div
                                style={{
                                    whiteSpace: 'pre-wrap',
                                    paddingLeft: 15,
                                    paddingRight: 15,
                                }}
                            >
                                <ReactMarkdown remarkPlugins={[gfm]}>
                                    {
                                        apiData.caproverOneClickApp.instructions
                                            .start
                                    }
                                </ReactMarkdown>
                            </div>
                            <div style={{ height: 40 }} />
                            <OneClickVariablesSection
                                oneClickAppVariables={
                                    apiData.caproverOneClickApp.variables
                                }
                                onNextClicked={(values) => {
                                    const template = Utils.copyObject(
                                        self.state.apiData!
                                    )
                                    const valuesAugmented =
                                        Utils.copyObject(values)

                                    template.caproverOneClickApp.variables.push(
                                        {
                                            id: ONE_CLICK_ROOT_DOMAIN_VAR_NAME,
                                            label: 'CapRover root domain',
                                        }
                                    )
                                    valuesAugmented[
                                        ONE_CLICK_ROOT_DOMAIN_VAR_NAME
                                    ] = self.state.rootDomain

                                    const valuesArray = Object.keys(
                                        valuesAugmented
                                    ).map((key) => {
                                        return {
                                            key: key,
                                            value: valuesAugmented[key],
                                        }
                                    })

                                    // Navigate to deployment page with template and values
                                    const templateStr = encodeURIComponent(
                                        JSON.stringify(template)
                                    )
                                    const valuesArrayStr = encodeURIComponent(
                                        JSON.stringify(valuesArray)
                                    )
                                    const appName = encodeURIComponent(
                                        self.props.match.params.appName
                                    )

                                    const templateName =
                                        new URLSearchParams(
                                            self.props.location.search
                                        ).get(
                                            DEPLOYMENT_QUERY_PARAM_TEMPLATE_NAME
                                        ) || ''

                                    const deployUrl = `/apps/oneclick/deployment?${DEPLOYMENT_QUERY_PARAM_TEMPLATE}=${templateStr}&${DEPLOYMENT_QUERY_PARAM_VALUES_ARRAY}=${valuesArrayStr}&${DEPLOYMENT_QUERY_PARAM_APP_NAME}=${appName}&${DEPLOYMENT_QUERY_PARAM_TEMPLATE_NAME}=${templateName}`
                                    self.props.history.push(deployUrl)
                                }}
                            />
                        </Card>
                    </Col>
                </Row>
            </div>
        )
    }
}
