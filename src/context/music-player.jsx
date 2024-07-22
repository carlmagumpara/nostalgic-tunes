import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Container, Navbar, Button, Offcanvas, ListGroup } from 'react-bootstrap';
import AudioPlayer, { RHAP_UI } from 'react-h5-audio-player';
import { MdOutlineShuffle, MdQueueMusic } from 'react-icons/md';
import logo from 'src/assets/logo.png';
import 'react-h5-audio-player/lib/styles.css';
import MusicItem from 'src/pages/dashboard/music-item';

const Context = createContext();

export const MusicPlayerProvider = ({ children }) => {
  const player = useRef(null);
  const [current, setCurrent] = useState(0);
  const [playlist, setPlaylist] = useState([]);
  const [status, setStatus] = useState('Stopped'); // Playing, Paused
  const [shuffle, setShuffle] = useState(false);
  const [show, setShow] = useState(false);

  const handleClose = () => setShow(false);

  const handleShow = () => setShow(true);

  useEffect(() => {
    document.title = playlist[current] ? `${playlist[current]?.title} - ${playlist[current]?.artist}` : 'Nostalgic Tunes';
  }, [current, status]);

  const onPlay = () => {

    setStatus('Playing');
  };

  const onPause = () => {

    setStatus('Paused');
  };

  const onEnded = () => {
    onClickNext();
    setStatus('Ended');
  };

  const onClickNext = () => {
    if(playlist.length !== current + 1) {
      setCurrent(current + 1);
    }
  };

  const onClickPrevious = () => {
    if(current !== 0) {
      setCurrent(current - 1);
    }
  };

  const onSelect = (item, index) => {
    setCurrent(index);
    setPlaylist((playlist ?? []).filter((item, _index) => _index >= current));
  };

  const shuffleArray = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  return (
    <Context.Provider
      value={{ player, current, setCurrent, status, playlist, setPlaylist }}
    >
      <div style={{ paddingBottom: 200 }}>
        {children}
      </div>
      <Navbar fixed="bottom" className="bg-white p-0">
        <div style={{ width: '100%' }}>
          <div className="d-flex justify-content-between align-items-center p-3">
            <div className="d-flex">
              <div className="flex-shrink-0">
                <img style={{ width: 40 }} src={playlist[current]?.pictureBase64 ?? logo} alt="..." />
              </div>
              <div className="flex-grow-1 ms-3">
                <h6 className="mb-0">{playlist[current]?.title ?? 'Title'}</h6>
                <p className="mb-0">{playlist[current]?.artist ?? 'Artist'} | {playlist[current]?.album ?? 'Album'}</p>
              </div>
            </div>
            {status}
          </div>
          <AudioPlayer
            ref={player}
            layout="horizontal"
            autoPlay
            src={playlist[current]?.fileUrl ?? ''}
            onPlay={onPlay}
            onPause={onPause}
            onEnded={onEnded}
            onClickNext={onClickNext}
            onClickPrevious={onClickPrevious}
            showJumpControls={false}
            showSkipControls
            showFilledVolume
            customAdditionalControls={
              [
                RHAP_UI.LOOP,
                (
                  <Button
                    variant="link"
                    style={{ color: '#aeaeae' }}
                    onClick={() => {
                      // setShuffle(!shuffle);
                      // setCurrent(0);
                      // setPlaylist(moveIndexToBeginning(playlist, current));

                      setPlaylist(shuffleArray(playlist));
                    }}
                  >
                    <MdOutlineShuffle size={26} />
                  </Button>
                ),
                (
                  <Button
                    variant="link"
                    style={{ color: '#aeaeae' }}
                    onClick={handleShow}
                  >
                    <MdQueueMusic size={26} />
                  </Button>
                ),
              ]
            }
          />
        </div>
      </Navbar>
      <Offcanvas show={show} onHide={handleClose} placement="end">
        <Offcanvas.Header closeButton>
          <Offcanvas.Title>Queue</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>
          <ListGroup 
            className="mb-5"
          >
            {(playlist ?? []).filter((item, _index) => _index >= current).map((item, index) => (
              <MusicItem 
                key={item.id} 
                index={index}
                item={item} 
                onSelect={onSelect} 
              />
            ))}
          </ListGroup>
        </Offcanvas.Body>
      </Offcanvas>
    </Context.Provider>
  );
};

export const useMusicPlayer = () => useContext(Context);