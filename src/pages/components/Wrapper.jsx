import { useState } from 'react';
import { Container, Row, Col, Nav, Navbar, NavDropdown, Collapse, Button, Modal } from 'react-bootstrap';
import { Outlet } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { isLoaded, useFirebase, useFirestore } from 'react-redux-firebase';
import { Link } from 'react-router-dom';
import { FaHome, FaUsers, FaCalendar, FaUser, FaSignOutAlt, FaLock, FaArchive, FaUpload } from 'react-icons/fa';
import { AiOutlineMenuFold, AiOutlineMenuUnfold } from 'react-icons/ai';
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
      <Navbar fixed="top" className="bg-white border-bottom">
        <Container fluid>
          <Navbar.Brand href="#home"><img src={logo} width={40} /> Nostalgic Tunes</Navbar.Brand>
          <Navbar.Toggle aria-controls="basic-navbar-nav" />
          <Navbar.Collapse className="justify-content-end">
            {!isLoaded(auth) ? (
              <Loader />
            ) : (
              <>
                <Button className="me-3" onClick={handleShow}>
                  <FaUpload /> Upload
                </Button>
                <NavDropdown 
                  title={<span><img src={auth.photoURL} width="30" height="30" style={{ objectFit: 'cover' }} className="rounded-circle" /> {auth.displayName?.split(' ')?.[0] ?? auth.uid}</span>} 
                  id="basic-nav-dropdown"
                  align="end"
                >
                  <NavDropdown.Item as={Link} to="/">
                    <FaHome /> Dashboard
                  </NavDropdown.Item>
                  <NavDropdown.Divider />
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
          <Outlet />
        </Container>
      </div>
      <Modal show={show} onHide={handleClose} size="xl">
        <Modal.Header closeButton>
          <Modal.Title>Upload MP3 or M4A File</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <MusicUploader

          />
        </Modal.Body>
{/*        <Modal.Footer>
          <Button variant="secondary" onClick={handleClose}>
            Close
          </Button>
          <Button variant="primary" onClick={handleClose}>
            Save Changes
          </Button>
        </Modal.Footer>*/}
      </Modal>
    </MusicPlayerProvider>
  )
}

export default Wrapper;