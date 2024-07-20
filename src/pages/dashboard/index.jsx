import { useState, useEffect } from 'react';
import { Container, Row, Col } from 'react-bootstrap';
import MusicUploader from './music-uploader';
import MusicList from './music-list';

function Index() {
  return (
    <>
      <Row>
        <Col md={8}>
          <MusicList />
        </Col>
        <Col md={4}>
          <MusicUploader />
        </Col>
      </Row>
    </>
  );
}

export default Index;