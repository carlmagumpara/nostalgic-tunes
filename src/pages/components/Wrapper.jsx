import { useState } from 'react';
import { Alert, Button, Card, Col, Container, Modal, Nav, Navbar, Row } from 'react-bootstrap';
import { Link, Outlet } from 'react-router-dom';
import {
  FaGuitar,
  FaMusic,
  FaRecordVinyl,
  FaUpload,
  FaUsers,
} from 'react-icons/fa';
import { useMediaQuery } from 'react-responsive';
import logo from 'src/assets/logo.png';
import { useLibrary } from 'src/context/library';
import { MusicPlayerProvider } from 'src/context/music-player';
import LogoLoader from 'src/shared/logo-loader';
import MusicUploader from 'src/pages/songs/music-uploader';
import './Wrapper.scss';

function Wrapper() {
  const isTabletOrMobile = useMediaQuery({ query: '(max-width: 1224px)' });
  const { tracks, loading, error, refresh } = useLibrary();
  const [show, setShow] = useState(false);

  const handleClose = () => setShow(false);

  return (
    <MusicPlayerProvider>
      <Navbar fixed="top" className="bg-dark border-0">
        <Container fluid>
          <Navbar.Brand className="text-white" as={Link} to="/">
            <img src={logo} width={40} alt="" className="me-2" />Nostalgic Tunes
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="main-navbar-nav" />
          <Navbar.Collapse id="main-navbar-nav" className="justify-content-end">
            <Nav className="ms-auto my-2 my-lg-0">
              <Nav.Link className="text-white" onClick={() => setShow(true)}>
                <FaUpload /> Upload
              </Nav.Link>
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <div className="nt-content">
        {loading ? <LogoLoader /> : null}
        {!loading && error ? (
          <Container className="py-5">
            <Alert variant="danger">
              <Alert.Heading>Could not load your library</Alert.Heading>
              <p>{error}</p>
              <Button variant="outline-danger" onClick={() => refresh().catch(() => {})}>
                Try again
              </Button>
            </Alert>
          </Container>
        ) : null}
        {!loading && !error ? (
          <Container>
            <Row>
              <Col md={{ span: 3 }}>
                <Card className="mb-3">
                  <Card.Body>
                    <Nav className={isTabletOrMobile ? '' : 'flex-column'}>
                      <Nav.Link as={Link} to="/"><FaMusic /> All Songs</Nav.Link>
                      <Nav.Link as={Link} to="/albums"><FaRecordVinyl /> Albums</Nav.Link>
                      <Nav.Link as={Link} to="/artists"><FaUsers /> Artists</Nav.Link>
                      <Nav.Link as={Link} to="/genres"><FaGuitar /> Genres</Nav.Link>
                    </Nav>
                  </Card.Body>
                </Card>
                <p className="text-secondary small text-center">{tracks.length} song{tracks.length === 1 ? '' : 's'} in your library</p>
              </Col>
              <Col md={{ span: 9 }}>
                <div className="mb-3">
                  <Outlet />
                </div>
              </Col>
            </Row>
          </Container>
        ) : null}
      </div>

      <Modal show={show} onHide={handleClose} size="xl" scrollable>
        <Modal.Header closeButton>
          <Modal.Title>Upload MP3 or M4A Files</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <MusicUploader handleClose={handleClose} />
        </Modal.Body>
      </Modal>
    </MusicPlayerProvider>
  );
}

export default Wrapper;
