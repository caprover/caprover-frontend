import { Card, Col, Row } from 'antd'
import { Boxes, Server } from 'lucide-react'
import { Component } from 'react'
import { localize } from '../../utils/Language'
import CardHeading from '../global/CardHeading'
import DockerRegistries from './DockerRegistries'
import Nodes from './Nodes'

export default class Cluster extends Component {
    render() {
        return (
            <div>
                <Row justify="center">
                    <Col lg={{ span: 20 }} xs={{ span: 23 }}>
                        <Card
                            title={
                                <CardHeading icon={Server}>
                                    {localize(
                                        'cluster.nodes_section_title',
                                        'Nodes'
                                    )}
                                </CardHeading>
                            }
                        >
                            <Nodes />
                        </Card>
                    </Col>
                </Row>
                <div style={{ height: 35 }} />
                <Row justify="center">
                    <Col lg={{ span: 20 }} xs={{ span: 23 }}>
                        <Card
                            id="docker-registries"
                            title={
                                <CardHeading icon={Boxes}>
                                    {localize(
                                        'cluster.docker_registries',
                                        'Docker Registries'
                                    )}
                                </CardHeading>
                            }
                        >
                            <DockerRegistries />
                        </Card>
                    </Col>
                </Row>
            </div>
        )
    }
    componentDidMount() {}
}
