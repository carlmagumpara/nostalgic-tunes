import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Container, Navbar } from 'react-bootstrap';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';

const Context = createContext();

export const MusicPlayerProvider = ({ children }) => {
  const player = useRef(null);
  const [current, setCurrent] = useState(null);
  const [status, setStatus] = useState('Stopped'); // Playing, Paused

  useEffect(() => {
    document.title = current ? `${current?.title} - ${current?.artist} (${status})` : 'Nostalgic Tunes';
  }, [current, status]);

  console.log('status', status);

  return (
    <Context.Provider
      value={{ player, current, setCurrent, status }}
    >
      <div style={{ paddingBottom: 200 }}>
        {children}
      </div>
      <Navbar fixed="bottom" className="bg-white p-0">
        <AudioPlayer
          ref={player}
          autoPlay
          src={current?.fileUrl ?? ''}
          onPlay={e => setStatus('Playing')}
          onPause={() => setStatus('Paused')}
          onEnded={() => setStatus('Ended')}
          onLoadedMetaData={e => console.log("onLoadedMetaData", e)}
        />
      </Navbar>
    </Context.Provider>
  );
};

export const useMusicPlayer = () => useContext(Context);