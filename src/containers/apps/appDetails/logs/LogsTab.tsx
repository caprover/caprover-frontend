import { ArrowRightOutlined } from '@ant-design/icons'
import { Button, Card } from 'antd'
import { Component } from 'react'
import { AppDetailsTabProps } from '../AppDetails'
import AppLogsView from '../deploy/AppLogsView'
import GoAccessLogs from './GoAccessLogs'

class LogsTab extends Component<AppDetailsTabProps, any> {
    render() {
        const self = this
        const appName = self.props.apiData.appDefinition.appName!
        return (
            <div>
                <Card>
                    <AppLogsView
                        appName={appName}
                        key={appName! + '-LogsView'}
                    />
                </Card>
                {self.createGoAccess()}
            </div>
        )
    }
    createGoAccess() {
        const self = this

        if (self.props.apiData.appDefinition.notExposeAsWebApp) return <div />

        if (!self.props.apiData.goAccessInfo.isEnabled)
            return (
                <Card style={{ marginTop: 16 }}>
                    Enable GoAccess Log Analyzer to view HTTP logs
                    <Button
                        style={{ marginLeft: 10 }}
                        onClick={() => {
                            self.props.history.push('/monitoring')
                        }}
                        shape="circle"
                        icon={<ArrowRightOutlined />}
                    />
                </Card>
            )

        return (
            <>
                <GoAccessLogs {...self.props} />
            </>
        )
    }
}

export default LogsTab
