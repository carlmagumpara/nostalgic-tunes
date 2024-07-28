import { useEffect, useState } from 'react';
import { useFirebase, useFirestoreConnect } from 'react-redux-firebase';
import { useSelector } from 'react-redux';
import { Card, ListGroup } from 'react-bootstrap';
import MusicItem from 'src/pages/songs/music-item';
import { useMusicPlayer } from 'src/context/music-player';
import { FaPlay } from "react-icons/fa";
import { Link } from 'react-router-dom';

function Index() {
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
  const items = (musics ?? []).reduce((accumulator, currentValue) => ({ 
    ...accumulator, 
    [currentValue.genre]: accumulator[currentValue.genre] ? [
      ...accumulator[currentValue.genre
    ], currentValue] : [currentValue]
  }), {});

  const onSelect = (item, index) => {
    setCurrent(index);
    setPlaylist(musics ?? []);
  };

  return (
    <Card className="">
      <Card.Body>
        <h5 className="mb-3">Genres ({Object.keys(items).length})</h5>
        <ListGroup 
          variant="flush"
        >
          {Object.keys(items).map((item, index) => (
            <ListGroup.Item 
              className={`rounded-0 d-flex justify-content-between align-items-center`}
            >
              <div className="d-flex">
                <div className="flex-grow-1">
                  <h6 className={`mb-0 small `}><Link to={`/search/genre/${encodeURIComponent(item)}`}>{item}</Link></h6>
                  <p className={`mb-0 small text-secondary`}>All Songs: {items[item].length}</p>
                </div>
              </div>
              <div
                as="button"
                onClick={() => {
                  setCurrent(0);
                  setPlaylist(items[item]);                  
                }} 
              >
                <FaPlay 
                  size={23} 
                />
              </div>
            </ListGroup.Item>
          ))}
        </ListGroup>
      </Card.Body>
    </Card>
  );
}

export default Index;