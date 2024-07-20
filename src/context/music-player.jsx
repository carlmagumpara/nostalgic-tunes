import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Container, Navbar } from 'react-bootstrap';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';

const Context = createContext();

export const MusicPlayerProvider = ({ children }) => {
  const player = useRef(null);
  const [current, setCurrent] = useState(null);
  const [playlist, setPlaylist] = useState([]);
  const [status, setStatus] = useState('Stopped'); // Playing, Paused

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

  console.log('status', status);

  return (
    <Context.Provider
      value={{ player, current, setCurrent, status, playlist, setPlaylist }}
    >
      <div style={{ paddingBottom: 200 }}>
        {children}
      </div>
      <Navbar fixed="bottom" className="bg-white p-0">
        <div style={{ width: '100%' }}>
          {playlist[current] ? (
            <div className="d-flex justify-content-between align-items-center p-3">
              <div className="d-flex">
                <div className="flex-shrink-0">
                  <img style={{ width: 40 }} src={playlist[current]?.pictureBase64} alt="..." />
                </div>
                <div className="flex-grow-1 ms-3">
                  <h6 className="mb-0">{playlist[current]?.title}</h6>
                  <p className="mb-0">{playlist[current]?.artist} | {playlist[current]?.album}</p>
                </div>
              </div>
              {status}
            </div>
          ) : null}
          <AudioPlayer
            ref={player}
            autoPlay
            src={playlist[current]?.fileUrl ?? ''}
            onPlay={onPlay}
            onPause={onPause}
            onEnded={onEnded}
            onClickNext={onClickNext}
            onClickPrevious={onClickPrevious}
            showSkipControls
            showFilledVolume
          />
        </div>
      </Navbar>
    </Context.Provider>
  );
};

export const useMusicPlayer = () => useContext(Context);