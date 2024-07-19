import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Container, Navbar } from 'react-bootstrap';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';

const Context = createContext();

export const MusicPlayerProvider = ({ children }) => {
  const player = useRef(null);
  const [playlist, setPlaylist] = useState({
    current: null,
    queue: [],
  });

  return (
    <Context.Provider
      value={{ player, playlist, setPlaylist }}
    >
      {children}
      <Navbar fixed="bottom">
        <AudioPlayer
          ref={player}
          autoPlay
          src={playlist?.current?.fileUrl ?? ''}
          onPlay={e => console.log("onPlay")}
        />
      </Navbar>
    </Context.Provider>
  );
};

export const useMusicPlayer = () => useContext(Context);