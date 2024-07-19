import { useEffect, useState } from 'react';
import { useFirebase } from 'react-redux-firebase';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';
import MusicItem from './music-item';

const filesPath = 'musics';

function MusicList() {
  const firebase = useFirebase();
  const [data, setData] = useState([]);

  useEffect(() => {
    const getFiles = async () => {
      const { items } = await firebase.storage().ref().child(filesPath).listAll();

      items.forEach(async (item) => {
        const url = await item.getDownloadURL();
        setData(state => [...state, url]);
      });
    };

    getFiles();
  }, []);

  return (
    <>
      {data.map(item => <MusicItem url={item} /> )}

{/*      {data.map(item => (
        <AudioPlayer
          autoPlay
          src={item}
          onPlay={e => console.log("onPlay")}
        />
      ))}*/}
    </>
  );
}

export default MusicList;