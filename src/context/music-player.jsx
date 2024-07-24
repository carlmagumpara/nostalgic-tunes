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

const durationToPercentage = (currentTime, totalDuration) => {
  // if (typeof currentTime !== 'number' || typeof totalDuration !== 'number' || totalDuration === 0) {
  //     throw new Error('Invalid arguments. Please provide valid numbers.');
  // }
  const percentage = (currentTime / totalDuration) * 100;

  return percentage.toFixed(2);
}

const secondsToMinutes = (seconds) => {
  const minutes = Math.floor(parseFloat(seconds) / 60);
  const remainingSeconds = Math.round(parseFloat(seconds) % 60);
  return `${minutes}:${remainingSeconds}`;
};

export const MusicPlayerProvider = ({ children }) => {
  const player_ref = useRef(null);
  const [current, setCurrent] = useState(parseInt(localStorage.getItem('current') ?? 0));
  const [playlist, setPlaylist] = useState(JSON.parse(localStorage.getItem('playlist') ?? '[]'));
  const [current_time, setCurrentTime] = useState(0);
  const [end_time, setEndTime] = useState(0);
  const [status, setStatus] = useState('Stopped'); // Playing, Paused
  const [shuffle, setShuffle] = useState(false);
  const [show, setShow] = useState(false);
  const isTabletOrMobile = useMediaQuery({ query: '(max-width: 1224px)' });

  const handleClose = () => setShow(false);

  const handleShow = () => setShow(true);

  console.log('current_time', current_time);

  useEffect(() => {
    localStorage.setItem('playlist', JSON.stringify(playlist));
    localStorage.setItem('current', current);
    // localStorage.setItem('current_time', current_time);
  }, [current, playlist, current_time])

  // useEffect(() => {
  //   setCurrentTime(0);
  // }, [current])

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

  const onListen = e => {
    setCurrentTime(parseFloat(e.target.currentTime));
    setEndTime(parseFloat(e.target.duration));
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
  };

  return (
    <Context.Provider
      value={{ 
        player: player_ref.current ?? null, 
        current, 
        setCurrent, 
        status, 
        playlist, 
        setPlaylist, 
        secondsToMinutes,
        onClickNext,
        onClickPrevious,
        shuffleRange
       }}
    >
      <div style={{ paddingBottom: 200 }}>
        {children}
      </div>
      <Navbar fixed="bottom" className="bg-white p-0">
        <div style={{ width: '100%' }}>
{/*          <div style={{ width: '100%' }}>
            <div style={{ transition: 'all 0.5s ease', backgroundColor: 'red', width: `${durationToPercentage(current_time, end_time)}%`, height: 4 }} />
          </div>*/}
          <AudioPlayer
            ref={player_ref}
            // onLoadedData={e => e.target.currentTime = current_time}
            header={
              <>
                <div className="d-flex justify-content-between align-items-center">
                  <div className="d-flex">
                    <div className="flex-shrink-0">
                      <img style={{ width: 40 }} className="rounded border" src={playlist[current]?.picture ?? logo} alt={playlist[current]?.title ?? 'Title'} />
                    </div>
                    <div className="flex-grow-1 ms-3">
                      <h6 className="mb-0 small">{playlist[current]?.title ?? 'Title'}</h6>
                      <p className="mb-0 small">{playlist[current]?.artist ?? 'Artist'} | {playlist[current]?.album ?? 'Album'}</p>
                    </div>
                  </div>
                  {status}
                </div>
              </>
            }
            layout="stacked"
            autoPlay
            src={playlist[current]?.fileUrl ?? ''}
            onPlay={onPlay}
            onPause={onPause}
            onEnded={onEnded}
            onListen={onListen}
            onClickNext={onClickNext}
            onClickPrevious={onClickPrevious}
            showJumpControls={false}
            showSkipControls
            showFilledVolume
            customAdditionalControls={
              [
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
                RHAP_UI.LOOP,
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

export const useMusicPlayer = () => useContext(Context) || {};