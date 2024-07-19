import { useState, useEffect } from 'react';
import { Container, Row, Col, Form, Button, Card, Alert } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux'
import { useFirebase, isLoaded, isEmpty } from 'react-redux-firebase';
import GoogleButton from 'react-google-button';
import logo from 'src/assets/logo.png';
import Password from './Password';

function Index() {
  const firebase = useFirebase();
  const navigate = useNavigate();

  const loginWithGoogle = async () => {
    await firebase.login({ provider: 'google', type: 'popup' });
  };

  return (
    <Container className="pt-5">
      <Row className="d-flex align-items-center">
        <Col md={{ span: 4, offset: 4 }}>
          <Card className="mb-5 mt-5">
            <Card.Body>
              <div className="p-3 text-center">
                <img src={logo} width={100} className="mb-3" />
              </div>
              <div className="d-flex justify-content-center align-items-center">
                <GoogleButton 
                  onClick={loginWithGoogle}
                />
              </div>
            </Card.Body>
          </Card>
          <div className="text-center  p-3 mt-5">
            <p className="lead">Copyright © 2023</p>
          </div>
        </Col>
      </Row>
    </Container>
  )
}

export default Index;
