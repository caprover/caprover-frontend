import {
    CaretRightOutlined,
    DeleteOutlined,
    FolderOpenOutlined,
    MoreOutlined,
    SaveOutlined,
} from '@ant-design/icons'
import type { MenuProps } from 'antd'
import {
    Affix,
    Button,
    Card,
    Col,
    Dropdown,
    Input,
    Modal,
    Row,
    Space,
    Tabs,
    Tag,
    Typography,
} from 'antd'
import classnames from 'classnames'
import { CapRoverModels } from 'caprover-api'
import deepEqual from 'deep-equal'
import { History } from 'history'
import { Fragment, RefObject } from 'react'
import { connect } from 'react-redux'
import { RouteComponentProps } from 'react-router'
import { Link } from 'react-router-dom'
import ApiManager from '../../../api/ApiManager'
import ProjectSelector from '../../../components/ProjectSelector'
import { IMobileComponent } from '../../../models/ContainerProps'
import IGoAccessInfo from '../../../models/IGoAccessInfo'
import { IHashMapGeneric } from '../../../models/IHashMapGeneric'
import ProjectDefinition from '../../../models/ProjectDefinition'
import { localize } from '../../../utils/Language'
import Toaster from '../../../utils/Toaster'
import Utils from '../../../utils/Utils'
import {
    buildVolumeUsageIndex,
    VolumeUsageIndex,
} from '../../../utils/volumeHelpers'
import ApiComponent from '../../global/ApiComponent'
import CenteredSpinner from '../../global/CenteredSpinner'
import ClickableLink from '../../global/ClickableLink'
import ErrorRetry from '../../global/ErrorRetry'
import { IAppDef } from '../AppDefinition'
import AppRuntimeStatus, { RuntimeDataStatus } from '../AppRuntimeStatus'
import onDeleteAppClicked from '../DeleteAppConfirm'
import EditableSpan from '../EditableSpan'
import AppConfigs from './AppConfigs'
import HttpSettings from './HttpSettings'
import Deployment from './deploy/Deployment'
import LogsTab from './logs/LogsTab'

const WEB_SETTINGS = 'WEB_SETTINGS'
const APP_CONFIGS = 'APP_CONFIGS'
const DEPLOYMENT = 'DEPLOYMENT'
const LOGS = 'LOGS'

export interface SingleAppApiData {
    appDefinition: IAppDef
    rootDomain: string
    captainSubDomain: string
    defaultNginxConfig: string
    projects: ProjectDefinition[]
    goAccessInfo: IGoAccessInfo
}

type DeploymentSettings = Partial<
    Pick<
        IAppDef,
        | 'appPushWebhook'
        | 'appDeployTokenConfig'
        | 'captainDefinitionRelativeFilePath'
    >
>

function preserveDraftFields<T extends IAppDef>(
    saved: T,
    draft: T,
    refreshed: T
): T {
    const appDefinition = { ...refreshed }
    const fields = { ...saved, ...draft }
    for (const key in fields) {
        if (!deepEqual(saved[key], draft[key], { strict: true })) {
            appDefinition[key] = draft[key]
        }
    }
    return appDefinition
}

export interface AppDetailsTabProps {
    history: History
    apiData: SingleAppApiData
    apiManager: ApiManager
    updateApiData: Function
    onUpdateConfigAndSave: (settings?: DeploymentSettings) => Promise<boolean>
    reFetchData: () => void
    setLoading: (value: boolean) => void
    isMobile: boolean
}

interface PropsInterface extends RouteComponentProps<any> {
    mainContainer: RefObject<HTMLDivElement>
    isMobile: boolean
}

export class AppDetails extends ApiComponent<
    PropsInterface,
    {
        isLoading: boolean
        apiData: SingleAppApiData | undefined
        activeTabKey: string
        renderCounterForAffixBug: number
        volumeUsageIndex: VolumeUsageIndex
        appRuntime: CapRoverModels.AppRuntimeDetails | undefined
        runtimeDataStatus: RuntimeDataStatus
        editAppDataForModal:
            | {
                  appName: string
                  description: string
                  parentProjectId: string
                  tags: string[]
              }
            | undefined
    }
> {
    private reRenderTriggered = false
    private updateRuntimeInterval: any
    private confirmedAppNameToDelete: string = ''
    private volumesToDelete: IHashMapGeneric<boolean> = {}
    private savedAppDefinition?: {
        app: IAppDef
        needsRefresh: boolean
    }

    constructor(props: any) {
        super(props)

        this.state = {
            activeTabKey: WEB_SETTINGS,
            isLoading: true,
            renderCounterForAffixBug: 0,
            apiData: undefined,
            editAppDataForModal: undefined,
            volumeUsageIndex: {},
            appRuntime: undefined,
            runtimeDataStatus: RuntimeDataStatus.Loading,
        }
    }

    goBackToApps() {
        this.props.history.push('/apps')
    }

    onUpdateConfigAndSave(settings?: DeploymentSettings): Promise<boolean> {
        const self = this
        const current = self.state.apiData?.appDefinition
        const appName = current?.appName
        const saved = self.savedAppDefinition
        if (
            !current ||
            !appName ||
            self.willUnmountSoon ||
            appName !== self.props.match.params.appName
        ) {
            return Promise.resolve(false)
        }
        if (
            saved?.needsRefresh ||
            (settings && saved?.app.appName !== appName)
        ) {
            return self.reFetchData(true).then(function (refetched) {
                if (!refetched || appName !== self.props.match.params.appName) {
                    return false
                }
                return self.onUpdateConfigAndSave(settings)
            })
        }

        const base = settings ? saved!.app : current
        const appDef = { ...Utils.copyObject(base), ...settings }
        self.setState({ isLoading: true })
        return self.apiManager
            .updateConfigAndSave(appName, appDef)
            .then(function () {
                if (
                    self.willUnmountSoon ||
                    appName !== self.props.match.params.appName
                ) {
                    return false
                }
                // The server can generate credentials on save. Refresh before
                // sending another full definition so they are preserved.
                self.savedAppDefinition = {
                    app: settings ? base : appDef,
                    needsRefresh: true,
                }
                return self.reFetchData(!!settings)
            })
            .catch(Toaster.createCatcher())
            .then(function (refetched) {
                if (
                    !self.willUnmountSoon &&
                    appName === self.props.match.params.appName
                ) {
                    self.setState({ isLoading: false })
                }
                return !!refetched
            })
    }

    createProjectBreadcrumbs() {
        const self = this
        const apiData = self.state.apiData
        const app = apiData?.appDefinition
        if (!app || !apiData) {
            throw new Error('App not found')
        }

        let currentProjectId = app.projectId

        if (!currentProjectId || !currentProjectId.trim()) {
            return <div />
        }

        const projectMap = {} as IHashMapGeneric<ProjectDefinition>

        apiData.projects.forEach((it) => {
            projectMap[it.id] = it
        })

        const projectsBreadCrumbs = [] as ProjectDefinition[]

        // This loop constructs the project breadcrumbs by traversing the project hierarchy
        // starting from the current project and moving up to its parent projects.
        while (currentProjectId) {
            const currentProject: ProjectDefinition | undefined =
                projectMap[currentProjectId]
            if (currentProject) {
                projectsBreadCrumbs.unshift(currentProject)
                currentProjectId = currentProject.parentProjectId
            } else {
                break
            }
        }

        return (
            <div style={{ marginBottom: 10, fontSize: 12 }}>
                <FolderOpenOutlined
                    style={{
                        marginInlineEnd: 5,
                    }}
                />
                {projectsBreadCrumbs.map((project, index) => (
                    <Fragment key={project.id}>
                        <Link
                            to={`/apps?projectId=${project.id}`}
                            style={{
                                // keeps the link above the absolutely positioned menu row
                                position: 'relative',
                                marginInlineStart: 5,
                                marginInlineEnd: 5,
                            }}
                        >
                            {project.name}
                        </Link>
                        {index < projectsBreadCrumbs.length - 1 && (
                            <CaretRightOutlined />
                        )}
                    </Fragment>
                ))}
            </div>
        )
    }

    createAppHeader() {
        const self = this
        const app = self.state.apiData?.appDefinition
        if (!app) {
            throw new Error('App not found')
        }

        const appName = app.appName || ''
        const appRuntime =
            self.state.appRuntime?.appName === appName
                ? self.state.appRuntime
                : undefined

        const onEditClicked = () => {
            self.setState({
                editAppDataForModal: {
                    parentProjectId: app.projectId || '',
                    appName: appName,
                    description: app.description || '',
                    tags: (app.tags || []).map((it) => it.tagName),
                },
            })
        }

        const items: MenuProps['items'] = [
            {
                key: '1',
                label: (
                    <ClickableLink onLinkClicked={() => onEditClicked()}>
                        {localize('apps.edit', 'Edit')}
                    </ClickableLink>
                ),
            },
            {
                key: '2',
                label: (
                    <ClickableLink onLinkClicked={() => self.goBackToApps()}>
                        {localize('apps.close_tooltip', 'Close')}
                    </ClickableLink>
                ),
            },
        ]

        return (
            <div className="app-details-heading">
                <div
                    style={{
                        position: 'absolute',
                        margin: 18,
                        left: 0,
                        right: 0,
                        top: 0,
                    }}
                >
                    <Row justify={'end'}>
                        <Col>
                            <Dropdown trigger={['click']} menu={{ items }}>
                                <a
                                    href="#/"
                                    onClick={(e) => e.preventDefault()}
                                >
                                    <Space>
                                        <MoreOutlined
                                            style={{ fontSize: `1.6em` }}
                                        />
                                    </Space>
                                </a>
                            </Dropdown>
                        </Col>
                    </Row>
                </div>
                <div>{self.createProjectBreadcrumbs()}</div>

                <h2
                    style={{
                        marginBottom: 5,
                        marginTop: 0,
                    }}
                >
                    <Space size={4} align="center">
                        <AppRuntimeStatus
                            appName={appName}
                            runtime={appRuntime}
                            runtimeDataStatus={self.state.runtimeDataStatus}
                            isMobile={self.props.isMobile}
                        />
                        <EditableSpan
                            onEditClick={() => {
                                onEditClicked()
                            }}
                        >
                            {appName}
                        </EditableSpan>
                    </Space>
                </h2>

                {app.tags && app.tags.length > 0 && (
                    <span>
                        {app.tags.map((tag, index) => (
                            <Tag key={index}>{tag.tagName}</Tag>
                        ))}
                    </span>
                )}
                {self.createDescription()}
            </div>
        )
    }

    createDescription(): import('react').ReactNode {
        const self = this
        const app = self.state.apiData?.appDefinition
        if (!app) {
            throw new Error('App not found')
        }

        if (!app.description) return <div />

        return (
            <div className="app-details-description">
                <Typography.Paragraph
                    style={{
                        fontSize: 14,
                        fontWeight: 400,
                        whiteSpace: 'pre-wrap',
                    }}
                    ellipsis={{
                        rows: 1,
                        expandable: true,
                        symbol: 'more',
                    }}
                >
                    {app.description}
                </Typography.Paragraph>
            </div>
        )
    }

    render() {
        const self = this

        if (!self.state.apiData && self.state.isLoading) {
            return <CenteredSpinner />
        }

        if (!self.reRenderTriggered) {
            // crazy hack to make sure the Affix is showing (delete and save & update)
            self.reRenderTriggered = true
            setTimeout(function () {
                self.setState({ renderCounterForAffixBug: 1 })
            }, 50)
        }

        if (!self.state.apiData) {
            return <ErrorRetry />
        }

        const tabProps: AppDetailsTabProps = {
            history: this.props.history,
            isMobile: this.props.isMobile,
            setLoading: (value) =>
                this.setState({
                    isLoading: value,
                }),
            reFetchData: () => this.reFetchData(),
            apiData: Utils.copyObject(this.state.apiData!),
            apiManager: this.apiManager,
            updateApiData: (newData: any) =>
                this.setState({
                    apiData: newData,
                }),
            onUpdateConfigAndSave: (settings) =>
                self.onUpdateConfigAndSave(settings),
        }

        return (
            <Row className="app-details-page">
                {self.createEditAppModal()}
                <Col span={24}>
                    <Card
                        className="app-details-card"
                        title={self.createAppHeader()}
                    >
                        {this.state.isLoading && (
                            <div
                                style={{
                                    position: 'absolute',
                                    left: '50%',
                                }}
                            >
                                <CenteredSpinner />
                            </div>
                        )}
                        <Tabs
                            defaultActiveKey={WEB_SETTINGS}
                            onChange={(key) => {
                                self.setState({ activeTabKey: key })
                            }}
                            className={classnames({
                                disabled: this.state.isLoading,
                            })}
                            items={[
                                {
                                    key: WEB_SETTINGS,
                                    label: (
                                        <span className="unselectable-span">
                                            {localize(
                                                'apps.http_settings_tab',
                                                'HTTP Settings'
                                            )}
                                        </span>
                                    ),
                                    children: <HttpSettings {...tabProps} />,
                                },
                                {
                                    key: APP_CONFIGS,
                                    label: (
                                        <span className="unselectable-span">
                                            {localize(
                                                'apps.app_configs_tab',
                                                'App Configs'
                                            )}
                                        </span>
                                    ),
                                    children: (
                                        <AppConfigs
                                            {...tabProps}
                                            volumeUsageIndex={
                                                this.state.volumeUsageIndex ||
                                                {}
                                            }
                                        />
                                    ),
                                },
                                {
                                    key: DEPLOYMENT,
                                    label: (
                                        <span className="unselectable-span">
                                            {localize(
                                                'apps.app_deployment_tab',
                                                'Deployment'
                                            )}
                                        </span>
                                    ),
                                    children: (
                                        <Deployment
                                            key={
                                                tabProps.apiData.appDefinition
                                                    .appName
                                            }
                                            {...tabProps}
                                            settingsNeedRefresh={
                                                this.savedAppDefinition
                                                    ?.needsRefresh
                                            }
                                            reFetchData={() =>
                                                this.reFetchData(true)
                                            }
                                        />
                                    ),
                                },
                                {
                                    key: LOGS,
                                    label: (
                                        <span className="unselectable-span">
                                            {localize(
                                                'apps.app_logs_tab',
                                                'Logs'
                                            )}
                                        </span>
                                    ),
                                    children: <LogsTab {...tabProps} />,
                                },
                            ]}
                        ></Tabs>
                        <div className="app-actions-spacer" />

                        <Affix
                            offsetBottom={0}
                            target={() => {
                                const newLocal = self.props.mainContainer
                                return newLocal && newLocal.current
                                    ? newLocal.current
                                    : window
                            }}
                        >
                            <div
                                className={classnames({
                                    'app-details-actions': true,
                                    'hide-on-demand':
                                        self.state.activeTabKey ===
                                            DEPLOYMENT ||
                                        self.state.activeTabKey === LOGS,
                                    disabled: this.state.isLoading,
                                })}
                            >
                                <Row justify="center" gutter={20}>
                                    <Col span={8}>
                                        <div className="app-delete-action">
                                            <Button
                                                style={{
                                                    minWidth: self.props
                                                        .isMobile
                                                        ? 35
                                                        : 135,
                                                }}
                                                danger
                                                size="large"
                                                onClick={() =>
                                                    onDeleteAppClicked(
                                                        [
                                                            Utils.copyObject(
                                                                self.state
                                                                    .apiData!
                                                                    .appDefinition
                                                            ),
                                                        ],
                                                        [],
                                                        self.apiManager,
                                                        (success) => {
                                                            // with or without error, go back to apps
                                                            self.goBackToApps()
                                                        }
                                                    )
                                                }
                                            >
                                                {self.props.isMobile ? (
                                                    <DeleteOutlined />
                                                ) : (
                                                    localize(
                                                        'apps.delete_app_button',
                                                        'Delete app'
                                                    )
                                                )}
                                            </Button>
                                        </div>
                                    </Col>
                                    <Col span={8}>
                                        <div className="app-save-action">
                                            <Button
                                                style={{
                                                    minWidth: self.props
                                                        .isMobile
                                                        ? 35
                                                        : 135,
                                                }}
                                                type="primary"
                                                size="large"
                                                onClick={() =>
                                                    self.onUpdateConfigAndSave()
                                                }
                                            >
                                                {self.props.isMobile ? (
                                                    <SaveOutlined />
                                                ) : (
                                                    localize(
                                                        'apps.edit_app_config',
                                                        'Save & Restart'
                                                    )
                                                )}
                                            </Button>
                                        </div>
                                    </Col>
                                </Row>
                            </div>
                        </Affix>
                    </Card>
                </Col>
            </Row>
        )
    }

    createEditAppModal() {
        const self = this

        const editAppDataForModal = self.state.editAppDataForModal

        if (!editAppDataForModal) return <div />

        return (
            <Modal
                title={
                    localize('apps.edit_app_title', 'Edit app: ') +
                    ` "${self.state.apiData?.appDefinition.appName}"`
                }
                okText={localize('apps.edit_app_config', 'Save & Restart')}
                onCancel={() =>
                    self.setState({ editAppDataForModal: undefined })
                }
                onOk={() => {
                    const newData = Utils.copyObject(self.state.apiData)
                    if (!newData) return

                    const isNameChanged =
                        newData.appDefinition.appName !==
                        editAppDataForModal.appName

                    const editAppDataForModalCopy = Utils.copyObject(
                        self.state.editAppDataForModal
                    )
                    if (!editAppDataForModalCopy) return

                    self.setState({
                        isLoading: true,
                        editAppDataForModal: undefined,
                    })

                    return Promise.resolve()
                        .then(() => {
                            if (isNameChanged) {
                                Toaster.toastInfo('Renaming the app...')
                                return self.apiManager.renameApp(
                                    newData.appDefinition.appName!,
                                    editAppDataForModalCopy.appName
                                )
                            }
                        })
                        .then(() => {
                            const saved = self.savedAppDefinition
                            if (
                                isNameChanged &&
                                saved &&
                                saved.app.appName ===
                                    newData.appDefinition.appName
                            ) {
                                // The same saved definition is the draft baseline after rename.
                                saved.app = {
                                    ...saved.app,
                                    appName: editAppDataForModalCopy.appName,
                                }
                            }
                            newData.appDefinition.appName =
                                editAppDataForModalCopy.appName
                            newData.appDefinition.projectId =
                                editAppDataForModalCopy.parentProjectId
                            newData.appDefinition.description =
                                editAppDataForModalCopy.description
                            newData.appDefinition.tags =
                                editAppDataForModalCopy.tags.map((it) => {
                                    return { tagName: it }
                                })

                            self.props.history.replace(
                                '/apps/details/' +
                                    editAppDataForModalCopy.appName
                            )
                            self.setState({
                                apiData: newData,
                                appRuntime: undefined,
                                runtimeDataStatus: RuntimeDataStatus.Loading,
                            })

                            setTimeout(() => {
                                // posting after a delay to ensure the state is updated!!
                                // maybe it's fine to post on the same thread, but I am not sure if React stays the same in future versions.
                                self.onUpdateConfigAndSave()
                            }, 200)
                        })
                }}
                open={!!editAppDataForModal}
            >
                <p>
                    {localize(
                        'apps.rename_warning',
                        'If you rename the app that is used internally by other apps, make sure to update the address as well to avoid problems.'
                    )}
                </p>
                <div style={{ height: 20 }} />
                <div>
                    <Input
                        addonBefore={localize('apps.app_edit_name', 'App name')}
                        placeholder="my-awesome-app"
                        value={editAppDataForModal.appName}
                        onChange={(e) => {
                            const newData =
                                Utils.copyObject(editAppDataForModal)
                            newData.appName = e.target.value.trim()
                            self.setState({ editAppDataForModal: newData })
                        }}
                    />
                    <div style={{ height: 32 }} />
                    <Input
                        addonBefore={localize('apps.app_edit_tags', 'Tags')}
                        placeholder="tag1,another-tag,yet-another <comma separated>"
                        value={editAppDataForModal.tags.join(',')}
                        onChange={(e) => {
                            const newData =
                                Utils.copyObject(editAppDataForModal)
                            newData.tags = e.target.value
                                .trim()
                                .split(',')
                                .map((it) => it.trim())
                            self.setState({ editAppDataForModal: newData })
                        }}
                    />

                    <div
                        style={{
                            marginTop: 32,
                            marginBottom: 5,
                        }}
                    >
                        {localize('apps.parent_project', 'Parent project')}
                    </div>
                    <ProjectSelector
                        allProjects={self.state.apiData?.projects || []}
                        selectedProjectId={
                            editAppDataForModal.parentProjectId || ''
                        }
                        onChange={(value: string) => {
                            const newData =
                                Utils.copyObject(editAppDataForModal)
                            newData.parentProjectId = value.trim()
                            self.setState({
                                editAppDataForModal: newData,
                            })
                        }}
                        excludeProjectId={'NONE'}
                    />
                    <div
                        style={{
                            marginTop: 32,
                            marginBottom: 5,
                        }}
                    >
                        {localize('apps.app_edit_description', 'Description')}
                    </div>
                    <Input.TextArea
                        rows={4}
                        placeholder={localize(
                            'apps.description_placeholder',
                            'This app is just so awesome!\nAnother line!'
                        )}
                        value={editAppDataForModal.description}
                        onChange={(e) => {
                            const newData =
                                Utils.copyObject(editAppDataForModal)
                            newData.description = e.target.value
                            self.setState({
                                editAppDataForModal: newData,
                            })
                        }}
                    />
                    <div style={{ height: 20 }} />
                </div>
            </Modal>
        )
    }

    componentDidMount() {
        this.reFetchData()
        const self = this
        this.updateRuntimeInterval = setInterval(function () {
            self.refreshRuntime()
        }, 20000)
    }

    componentWillUnmount() {
        // @ts-ignore
        if (super.componentWillUnmount) super.componentWillUnmount()
        if (this.updateRuntimeInterval) {
            clearInterval(this.updateRuntimeInterval)
        }
    }

    reFetchData(preserveDraft = false): Promise<boolean> {
        const self = this
        const appName = self.props.match.params.appName
        self.setState({ isLoading: true })
        return Promise.all([
            self.apiManager.getAllApps(),
            self.apiManager.getAllProjects(),
            self.apiManager.getGoAccessInfo(),
        ])
            .then(function (dataReturns: any) {
                if (
                    self.willUnmountSoon ||
                    appName !== self.props.match.params.appName
                ) {
                    return false
                }
                const getAppsResp = dataReturns[0]
                const projects = dataReturns[1].projects || []
                const goAccessInfo = dataReturns[2]
                const appDefinitions = getAppsResp.appDefinitions || []

                // Build index from FULL list before filtering to current app
                const volumeUsageIndex = buildVolumeUsageIndex(appDefinitions)

                for (let index = 0; index < appDefinitions.length; index++) {
                    const element: IAppDef = appDefinitions[index]
                    if (element.appName === appName) {
                        const saved = self.savedAppDefinition?.app
                        const draft = self.state.apiData?.appDefinition
                        const appDefinition =
                            preserveDraft &&
                            saved &&
                            draft &&
                            saved.appName === appName &&
                            draft.appName === appName
                                ? preserveDraftFields(saved, draft, element)
                                : element
                        self.savedAppDefinition = {
                            app: element,
                            needsRefresh: false,
                        }
                        return new Promise<boolean>((resolve) => {
                            self.setState(
                                {
                                    isLoading: false,
                                    volumeUsageIndex,
                                    apiData: {
                                        projects: projects,
                                        appDefinition,
                                        rootDomain: getAppsResp.rootDomain,
                                        captainSubDomain:
                                            getAppsResp.captainSubDomain,
                                        defaultNginxConfig:
                                            getAppsResp.defaultNginxConfig,
                                        goAccessInfo,
                                    },
                                },
                                () => {
                                    self.refreshRuntime()
                                    resolve(true)
                                }
                            )
                        })
                    }
                }

                // App Not Found!
                self.goBackToApps()
                return false
            })
            .catch(Toaster.createCatcher())
            .then(function (refetched) {
                if (
                    !self.willUnmountSoon &&
                    appName === self.props.match.params.appName
                ) {
                    self.setState({ isLoading: false })
                }
                return !!refetched
            })
    }

    refreshRuntime(): Promise<void> {
        const self = this
        const appName =
            self.state.apiData?.appDefinition.appName ||
            self.props.match.params.appName

        return self.apiManager
            .getAppRuntime(appName)
            .then(function (appRuntime) {
                if (
                    !self.willUnmountSoon &&
                    appName ===
                        (self.state.apiData?.appDefinition.appName ||
                            self.props.match.params.appName)
                ) {
                    self.setState({
                        appRuntime,
                        runtimeDataStatus: RuntimeDataStatus.Ready,
                    })
                }
            })
            .catch(function () {
                if (
                    !self.willUnmountSoon &&
                    appName ===
                        (self.state.apiData?.appDefinition.appName ||
                            self.props.match.params.appName)
                ) {
                    self.setState({
                        runtimeDataStatus: RuntimeDataStatus.Failed,
                    })
                }
            })
    }
}

function mapStateToProps(state: any) {
    return {
        isMobile: state.globalReducer.isMobile,
    }
}

export default connect<IMobileComponent, any, any>(
    mapStateToProps,
    undefined
)(AppDetails)
