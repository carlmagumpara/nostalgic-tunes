import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Container, Navbar, Button, Offcanvas, ListGroup } from 'react-bootstrap';
import AudioPlayer, { RHAP_UI } from 'react-h5-audio-player';
import { MdOutlineShuffle, MdQueueMusic } from 'react-icons/md';
import logo from 'src/assets/logo.png';
import 'react-h5-audio-player/lib/styles.css';
import MusicItem from 'src/pages/dashboard/music-item';
import DraggableList from 'src/pages/dashboard/dragabble';
import { useMediaQuery } from 'react-responsive';

const Context = createContext();

export const MusicPlayerProvider = ({ children }) => {
  const player_ref = useRef(null);
  const [player, setPlayer] = useState(null);
  const [current, setCurrent] = useState(0);
  const [playlist, setPlaylist] = useState([]);
  const [status, setStatus] = useState('Stopped'); // Playing, Paused
  const [shuffle, setShuffle] = useState(false);
  const [show, setShow] = useState(false);
  const isTabletOrMobile = useMediaQuery({ query: '(max-width: 1224px)' });

  const handleClose = () => setShow(false);

  const handleShow = () => setShow(true);

  useEffect(() => {
    document.title = playlist[current] ? `${playlist[current]?.title} - ${playlist[current]?.artist}` : 'Nostalgic Tunes';

    if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: playlist[current]?.title,
            artist: playlist[current]?.artist,
            album: playlist[current]?.album,
            artwork: playlist[current]?.picture ? [
              {
                src: playlist[current]?.picture,
                // sizes: '256x256,384x384,512x512',
                // type: 'image/jpeg',
              },
            ] : []
        });

        navigator.mediaSession.setActionHandler('play', () => player?.audio.current.play());
        navigator.mediaSession.setActionHandler('pause', () => player?.audio.current.pause());
        navigator.mediaSession.setActionHandler('stop', () => player?.audio.current.stop());
        // navigator.mediaSession.setActionHandler('seekbackward', () => { /* Code excerpted. */ });
        // navigator.mediaSession.setActionHandler('seekforward', () => { /* Code excerpted. */ });
        // navigator.mediaSession.setActionHandler('seekto', () => { /* Code excerpted. */ });
        navigator.mediaSession.setActionHandler('previoustrack', () => onClickPrevious());
        navigator.mediaSession.setActionHandler('nexttrack', () => onClickNext());
        // navigator.mediaSession.setActionHandler('skipad', () => { /* Code excerpted. */ });
    }

  }, [current, status, playlist]);

  useEffect(() => {
    if (!player_ref.current) {
      return;
    }

    setPlayer(player_ref.current);
  }, []);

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

  const shuffleRange = (array, startIndex, endIndex) => {
    if (startIndex < 0 || endIndex >= array.length || startIndex >= endIndex) {
      throw new Error('Invalid range specified');
    }

    const rangeToShuffle = array.slice(startIndex, endIndex + 1);

    for (let i = rangeToShuffle.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rangeToShuffle[i], rangeToShuffle[j]] = [rangeToShuffle[j], rangeToShuffle[i]];
    }
    
    for (let i = startIndex, j = 0; i <= endIndex; i++, j++) {
      array[i] = rangeToShuffle[j];
    }
    
    return array;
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
                <img style={{ width: 40 }} src={playlist[current]?.picture ?? logo} alt="..." />
              </div>
              <div className="flex-grow-1 ms-3">
                <h6 className="mb-0 small">{playlist[current]?.title ?? 'Title'}</h6>
                <p className="mb-0 small">{playlist[current]?.artist ?? 'Artist'} | {playlist[current]?.album ?? 'Album'}</p>
              </div>
            </div>
            {status}
          </div>
          <AudioPlayer
            ref={player}
            layout={isTabletOrMobile ? 'stacked' : 'horizontal'}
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
                    onClick={() => setPlaylist(shuffleRange([...playlist], current + 1, playlist.length - 1))}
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
      <Offcanvas show={show} onHide={handleClose} placement="end" size="md" backdrop={false}>
        <Offcanvas.Header closeButton>
          <Offcanvas.Title>Queue</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>
          <ListGroup className="mb-3">
            <DraggableList
              key={JSON.stringify(playlist ?? [])}
              data={(playlist ?? [])}
              onIndeChanged={items => setPlaylist(items)}
            />
          </ListGroup>
        </Offcanvas.Body>
      </Offcanvas>
    </Context.Provider>
  );
};

export const useMusicPlayer = () => useContext(Context);