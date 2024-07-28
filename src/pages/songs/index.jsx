import { useEffect, useState } from 'react';
import { useFirebase, useFirestoreConnect } from 'react-redux-firebase';
import { useSelector } from 'react-redux';
import { Card, ListGroup } from 'react-bootstrap';
import MusicItem from './music-item';
import { useMusicPlayer } from 'src/context/music-player';
import { useParams } from 'react-router-dom';
import { titleCase } from 'src/utils';

function MusicList() {
  const { key, value } = useParams();
  const auth = useSelector(state => state.firebase.auth);
  const firebase = useFirebase();
  const { player, current, setCurrent, status, playlist, setPlaylist } = useMusicPlayer();
  useFirestoreConnect([
    { 
      collection: 'profiles',
      doc: auth.uid,
      subcollections: [
        {
          collection: 'musics',
          ...((key && value) ? {
            where: [[key, '==', value]],
          } : {}),
          orderBy: ['title', 'asc'],
        }
      ],
      storeAs: `musics-${auth.uid}-${key ?? 'none'}-${value ?? 'none'}`,
    },
  ]);

  const data = useSelector(({ firestore }) => firestore.ordered[`musics-${auth.uid}-${key ?? 'none'}-${value ?? 'none'}`]);
  const [musics, setMusics] = useState(data ?? []);

  useEffect(() => {
    if (data) {
      setMusics(data);
    }
  }, [data]);

  const onSelect = (item, index) => {
    setCurrent(index);
    setPlaylist(musics);
  };

  return (
    <Card className="">
      <Card.Body>
        <h5 className="mb-3">{(key && value) ? `${titleCase(key)}: ${value}`: 'All Songs'} ({(musics ?? []).length})</h5>
        <ListGroup 
          className="mb-5"
        >
          {musics.map((item, index) => (
            <MusicItem 
              key={item.id} 
              index={index}
              item={item} 
              onSelect={onSelect} 
            />
          ))}
        </ListGroup>
      </Card.Body>
    </Card>
  );
}

export default MusicList;