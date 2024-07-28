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
    [currentValue.album]: accumulator[currentValue.album] ? [
      ...accumulator[currentValue.album
    ], currentValue] : [currentValue]
  }), {});

  const onSelect = (item, index) => {
    setCurrent(index);
    setPlaylist(musics ?? []);
  };

  return (
    <Card className="">
      <Card.Body>
        <h5 className="mb-3">Albums ({Object.keys(items).length})</h5>
        <ListGroup 
          variant="flush"
        >
          {Object.keys(items).map((item, index) => (
            <ListGroup.Item 
              className={`rounded-0 d-flex justify-content-between align-items-center`}
            >
              <div className="d-flex">
                <div className="flex-shrink-0">
                  <img style={{ width: 40 }} src={items[item]?.[0]?.picture} alt="..." />
                </div>
                <div className="flex-grow-1 ms-3">
                  <h6 className={`mb-0 small`}>
                    <Link to={`/search/album/${encodeURIComponent(item)}`}>{item}</Link>
                  </h6>
                  <p className={`mb-0 small text-secondary`}>
                    <Link to={`/search/artist/${encodeURIComponent(items[item]?.[0]?.artist)}`}>{items[item]?.[0]?.artist}</Link>
                  </p>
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