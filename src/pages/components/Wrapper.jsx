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
import MusicUploader from 'src/pages/songs/music-uploader';
import { useMediaQuery } from 'react-responsive';

function Wrapper() {
  const isTabletOrMobile = useMediaQuery({ query: '(max-width: 1224px)' });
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
      <Navbar fixed="top" className="bg-dark opacity-75 border-0">
        <Container fluid>
          <Navbar.Brand className="text-white text-light" href="/" as={Link} to="/">
            <img src={logo} width={40} /> Nostalgic Tunes
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="basic-navbar-nav" />
          <Navbar.Collapse className="justify-content-end">
            {!isLoaded(auth) ? (
              <Loader />
            ) : (
              <>
                <Nav
                  className="ms-auto my-2 my-lg-0"
                  style={{ maxHeight: '100px' }}
                  navbarScroll
                >
                  <Nav.Link className="text-white text-light" onClick={handleShow}>
                    <FaUpload /> Upload
                  </Nav.Link>
                  <NavDropdown 
                    title={<img src={profile.avatarUrl} width="30" height="30" style={{ objectFit: 'cover' }} className="rounded-circle" />} 
                    align="end"
                  >
                    <NavDropdown.Item
                      onClick={async () => {
                        if (await confirm({ title: 'Logout', confirmation: 'Are you sure you want to logout?' })) {
                          await localStorage.removeItem('playlist');
                          await localStorage.removeItem('current');
                          await localStorage.removeItem('current_time');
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
                </Nav>
              </>
            )}
          </Navbar.Collapse>
        </Container>
      </Navbar>
      <div style={{ paddingTop: 100 }}>
        <Container>
          <Row>
            <Col md={{ span: 3 }}>
              <Card className="mb-3">
                <Card.Body>
                  <Nav className={isTabletOrMobile ? '' : 'flex-column'}>
                    <Nav.Link href="/" as={Link} to="/"><FaMusic /> All Songs</Nav.Link>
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