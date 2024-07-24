import { useEffect, useState } from 'react';
import { useFirebase, useFirestoreConnect } from 'react-redux-firebase';
import { useSelector } from 'react-redux';
import { Card, ListGroup } from 'react-bootstrap';
import MusicItem from './music-item';
import { useMusicPlayer } from 'src/context/music-player';

function MusicList() {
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
          orderBy: ['title', 'asc'],
        }
      ],
      storeAs: `musics-${auth.uid}`,
    },
  ]);

  const musics = useSelector(({ firestore }) => firestore.ordered[`musics-${auth.uid}`]);

  const onSelect = (item, index) => {
    setCurrent(index);
    setPlaylist(musics ?? []);
  };

  return (
    <Card className="border-0">
      <Card.Body>
        <h5 className="mb-3">Songs ({(musics ?? []).length})</h5>
        <ListGroup 
          className="mb-5"
          variant="flush"
        >
          {(musics ?? []).map((item, index) => (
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