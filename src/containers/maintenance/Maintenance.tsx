import { Card, Col, Collapse, Row } from 'antd'
import { Archive, ArrowUpCircle, Trash2 } from 'lucide-react'
import { Component } from 'react'
import { connect } from 'react-redux'
import { IMobileComponent } from '../../models/ContainerProps'
import { localize } from '../../utils/Language'
import CardHeading from '../global/CardHeading'
import AutomaticDiskCleanup from './AutomaticDiskCleanup'
import BackupCreator from './BackupCreator'
import CheckUpdate from './CheckUpdate'
import DiskCleanup from './DiskCleanup'

class Maintenance extends Component<
    {
        isMobile: boolean
    },
    {}
> {
    componentDidMount() {
        if (window.location.hash.endsWith('#disk-cleanup')) {
            document.getElementById('disk-cleanup')?.scrollIntoView()
        }
    }

    render() {
        return (
            <div>
                <Row justify="center" gutter={20}>
                    <Col
                        style={{ marginBottom: 20, marginTop: 20 }}
                        lg={{ span: 10 }}
                        xs={{ span: 23 }}
                    >
                        <Card
                            style={{ height: '100%' }}
                            title={
                                <CardHeading icon={ArrowUpCircle}>
                                    {localize(
                                        'maintenance.caprover_updates',
                                        'CapRover Updates'
                                    )}
                                </CardHeading>
                            }
                        >
                            <CheckUpdate isMobile={this.props.isMobile} />
                        </Card>
                    </Col>
                    <Col
                        style={{ marginBottom: 20, marginTop: 20 }}
                        lg={{ span: 10 }}
                        xs={{ span: 23 }}
                    >
                        <Card
                            style={{ height: '100%' }}
                            title={
                                <CardHeading icon={Archive}>
                                    {localize(
                                        'maintenance.configuration_backup',
                                        'Configuration Backup'
                                    )}
                                </CardHeading>
                            }
                        >
                            <BackupCreator isMobile={this.props.isMobile} />
                        </Card>
                    </Col>

                    <Col
                        id="disk-cleanup"
                        style={{ marginBottom: 20, marginTop: 20 }}
                        lg={{ span: 14 }}
                        xs={{ span: 23 }}
                    >
                        <Card
                            style={{ height: '100%' }}
                            title={
                                <CardHeading icon={Trash2}>
                                    {localize(
                                        'maintenance.docker_image_cleanup',
                                        'Docker Image Cleanup'
                                    )}
                                </CardHeading>
                            }
                        >
                            <h3>
                                {localize(
                                    'maintenance.automatic_cleanup',
                                    'Automatic Cleanup'
                                )}
                            </h3>
                            <AutomaticDiskCleanup
                                isMobile={this.props.isMobile}
                            />

                            <div style={{ marginBottom: 40 }} />

                            <Collapse
                                size="small"
                                items={[
                                    {
                                        key: '1',
                                        label: localize(
                                            'maintenance.manual_cleanup',
                                            'Manual Cleanup'
                                        ),
                                        children: (
                                            <DiskCleanup
                                                isMobile={this.props.isMobile}
                                            />
                                        ),
                                    },
                                ]}
                            />
                        </Card>
                    </Col>
                </Row>
            </div>
        )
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
)(Maintenance)
