import { CheckOutlined, CloseOutlined } from '@ant-design/icons'
import { Button, Checkbox, Col, Popover, Row, Switch } from 'antd'
import { IHashMapGeneric } from '../../models/IHashMapGeneric'
import {
    IProConfig,
    ProAlertActionType,
    ProAlertConfig,
} from '../../models/IProFeatures'
import { localize } from '../../utils/Language'
import Toaster from '../../utils/Toaster'
import Utils from '../../utils/Utils'
import ApiComponent from '../global/ApiComponent'
import CenteredSpinner from '../global/CenteredSpinner'

export default class ProFeaturesConfigs extends ApiComponent<
    { onRefreshRequested: () => void },
    {
        proConfigs: IProConfig | undefined
        saving: boolean
    }
> {
    private confirmedConfigs: IProConfig | undefined

    constructor(props: any) {
        super(props)
        this.state = {
            proConfigs: undefined,
            saving: false,
        }
    }

    fetchContent() {
        const self = this
        self.setState({ proConfigs: undefined })

        Promise.resolve()
            .then(function () {
                return self.apiManager.getProConfigs()
            })
            .then(function (result) {
                self.confirmedConfigs = Utils.copyObject(result.proConfigs)
                self.setState({
                    proConfigs: result.proConfigs,
                })
            })
            .catch(Toaster.createCatcher())
    }

    componentDidMount() {
        this.fetchContent()
    }

    render() {
        const self = this

        const proConfigs = self.state.proConfigs

        if (!proConfigs) {
            return <CenteredSpinner />
        }

        const baseConfigs: IHashMapGeneric<{
            text: string
            description: string
        }> = {}

        const alerts: IHashMapGeneric<{
            text: string
            description: string
        }> = {
            UserLoggedIn: {
                text: localize(
                    'pro_features.login_email_alerts',
                    'Login email alerts'
                ),
                description: localize(
                    'pro_features.get_notified_login',
                    'Get notified when someone logs in'
                ),
            },
            AppBuildSuccessful: {
                text: localize(
                    'pro_features.build_success_email_alerts',
                    'Build success email alerts'
                ),
                description: localize(
                    'pro_features.get_notified_build_success',
                    'Get notified when build succeeds'
                ),
            },
            AppBuildFailed: {
                text: localize(
                    'pro_features.build_failures_email_alerts',
                    'Build failures email alerts'
                ),
                description: localize(
                    'pro_features.get_notified_build_fail',
                    'Get notified when build fails'
                ),
            },
            LowDiskSpace: {
                text: localize(
                    'pro_features.low_disk_space_email_alerts',
                    'Low disk space email alerts'
                ),
                description: localize(
                    'pro_features.get_notified_low_disk_space',
                    'Get notified when disk space is low. CapRover checks daily the filesystem backing the Captain data directory on the node running CapRover.'
                ),
            },
        }

        return (
            <div>
                {Object.keys(baseConfigs).map((key) =>
                    self.createSwitch(
                        key,
                        baseConfigs[key].text,
                        baseConfigs[key].description
                    )
                )}

                <div style={{ height: 20 }} />

                {Object.keys(alerts).map((key) =>
                    self.createAlertRow(
                        key,
                        alerts[key].text,
                        alerts[key].description
                    )
                )}

                <Row justify="end">
                    <Button
                        type="primary"
                        loading={self.state.saving}
                        disabled={self.state.saving}
                        onClick={() => self.updateConfig(proConfigs)}
                    >
                        {localize('pro_features.save', 'Save')}
                    </Button>
                </Row>
            </div>
        )
    }
    createAlertRow(key: string, text: string, description: string): any {
        const self = this
        const proConfigs = self.state.proConfigs as IProConfig
        return (
            <div
                key={key}
                style={{
                    marginBottom: 15,
                }}
            >
                <Row>
                    <Col span={16}>
                        <Popover
                            placement="bottom"
                            content={
                                <div
                                    style={{
                                        maxWidth: 300,
                                        whiteSpace: 'pre-line',
                                    }}
                                >
                                    {description}
                                </div>
                            }
                        >
                            {text}
                        </Popover>
                    </Col>
                    <Col span={8}>
                        <div>
                            <Checkbox
                                disabled={self.state.saving}
                                checked={
                                    proConfigs.alerts.filter((it) => {
                                        return (
                                            it.event === key &&
                                            it.action.actionType ===
                                                ProAlertActionType.email
                                        )
                                    }).length > 0
                                }
                                onChange={(e) => {
                                    let newConfigs =
                                        Utils.copyObject(proConfigs)
                                    const checked = e.target.checked

                                    newConfigs.alerts =
                                        newConfigs.alerts.filter((it) => {
                                            if (
                                                it.event === key &&
                                                it.action.actionType ===
                                                    ProAlertActionType.email
                                            ) {
                                                // remove anyways (will later add if it's enabled)
                                                return false
                                            }
                                            return true
                                        })

                                    if (checked) {
                                        const newAlert: ProAlertConfig = {
                                            event: key as any,
                                            action: {
                                                actionType:
                                                    ProAlertActionType.email,
                                            },
                                        }
                                        newConfigs.alerts.push(newAlert)
                                    }
                                    self.setState({ proConfigs: newConfigs })
                                }}
                            >
                                {localize('pro_features.email', 'Email')}
                            </Checkbox>
                        </div>
                    </Col>
                </Row>
            </div>
        )
    }

    createSwitch(key: string, text: string, description: string) {
        const self = this
        const proConfigs = self.state.proConfigs as any
        return (
            <div
                key={key}
                style={{
                    marginBottom: 15,
                }}
            >
                <Switch
                    style={{ marginInlineEnd: 10, marginBottom: 3 }}
                    size="small"
                    disabled={self.state.saving}
                    checkedChildren={<CheckOutlined />}
                    unCheckedChildren={<CloseOutlined />}
                    checked={!!proConfigs[key]}
                    onChange={(checked) => {
                        const newConfigs = Utils.copyObject(proConfigs)
                        newConfigs[key] = !!checked
                        self.setState({ proConfigs: newConfigs })
                    }}
                />

                <Popover
                    placement="bottom"
                    content={
                        <div
                            style={{
                                maxWidth: 300,
                                whiteSpace: 'pre-line',
                            }}
                        >
                            {description}
                        </div>
                    }
                >
                    {text}
                </Popover>
            </div>
        )
    }

    updateConfig(proConfigs: IProConfig) {
        const self = this
        if (self.state.saving) return
        self.setState({ saving: true })
        return Promise.resolve()
            .then(function () {
                return self.apiManager.setProConfigs(proConfigs)
            })
            .then(function () {
                self.confirmedConfigs = Utils.copyObject(proConfigs)
                self.setState({ saving: false })
                self.fetchContent()
                self.props.onRefreshRequested()
            })
            .catch(function (error) {
                self.setState({
                    proConfigs: self.confirmedConfigs,
                    saving: false,
                })
                Toaster.createCatcher()(error)
            })
    }
}
