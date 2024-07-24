import { useState } from 'react';
import { Container, Row, Col, Nav, Navbar, NavDropdown, Collapse, Button, Modal, Card, ListGroup } from 'react-bootstrap';
import { Outlet, useNavigate, Link  } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { isLoaded, useFirebase, useFirestore } from 'react-redux-firebase';
import { FaHome, FaUsers, FaMusic, FaUser, FaSignOutAlt, FaLock, FaArchive, FaUpload, FaRecordVinyl, FaGuitar } from 'react-icons/fa';
import logo from 'src/assets/logo.png';
import './Wrapper.scss';
import { confirm } from 'src/shared/confirm';
import Loader from 'src/shared/loader';
import { useAntMessage } from 'src/context/ant-message';
import { MusicPlayerProvider } from 'src/context/music-player';
import MusicUploader from 'src/pages/dashboard/music-uploader';

function Wrapper() {
  const firebase = useFirebase();
  const { auth, profile } = useSelector(state => state.firebase);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const antMessage = useAntMessage();
  
  const [show, setShow] = useState(false);

  const handleClose = () => setShow(false);

  const handleShow = () => setShow(true);

  return (
    <MusicPlayerProvider>
      <Navbar fixed="top" className="bg-white border-0">
        <Container fluid>
          <Navbar.Brand href="#home"><img src={logo} width={40} /></Navbar.Brand>
          <Navbar.Toggle aria-controls="basic-navbar-nav" />
          <Navbar.Collapse className="justify-content-end">
            {!isLoaded(auth) ? (
              <Loader />
            ) : (
              <>
                <Button className="me-3" size="sm" onClick={handleShow}>
                  <FaUpload /> Upload
                </Button>
                <NavDropdown 
                  title={<span><img src={auth.photoURL} width="30" height="30" style={{ objectFit: 'cover' }} className="rounded-circle" /> {auth.displayName?.split(' ')?.[0] ?? auth.uid}</span>} 
                  id="basic-nav-dropdown"
                  align="end"
                >
                  <NavDropdown.Item
                    onClick={async () => {
                      if (await confirm({ title: 'Logout', confirmation: 'Are you sure you want to logout?' })) {
                        await dispatch({ type: 'USER_LOGOUT' });
                        await firebase.logout();
                        antMessage.success('Logout Successfully!');
                        navigate('/login');
                      }
                    }}
                  >
                    <FaSignOutAlt /> Logout
                  </NavDropdown.Item>
                </NavDropdown>
              </>
            )}
          </Navbar.Collapse>
        </Container>
      </Navbar>
      <div style={{ paddingTop: 100 }}>
        <Container>
          <Row>
            <Col md={{ span: 3 }}>
              <Card className="border-0 mb-3">
                <Card.Body>
                  <Nav className="flex-column">
                    <Nav.Link href="/" as={Link} to="/"><FaMusic /> Songs</Nav.Link>
                    <Nav.Link href="/albums" as={Link} to="/albums"><FaRecordVinyl /> Albums</Nav.Link>
                    <Nav.Link href="/artists" as={Link} to="/artists"><FaUsers /> Artists</Nav.Link>
                    <Nav.Link href="/genres" as={Link} to="/genres"><FaGuitar /> Genres</Nav.Link>
                  </Nav>
                </Card.Body>
              </Card>
            </Col>
            <Col md={{ span: 9 }}>
              <div className="mb-3">
                <Outlet />
              </div>
            </Col>
          </Row>
        </Container>
      </div>
      <Modal show={show} onHide={handleClose} size="xl">
        <Modal.Header closeButton>
          <Modal.Title>Upload MP3 or M4A File</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <MusicUploader
            handleClose={handleClose}
          />
        </Modal.Body>
      </Modal>
    </MusicPlayerProvider>
  )
}

export default Wrapper;