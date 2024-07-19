import { useEffect, useState } from 'react';
import { useFirebase, useFirestoreConnect } from 'react-redux-firebase';
import { useSelector } from 'react-redux';
import { ListGroup } from 'react-bootstrap';
import MusicItem from './music-item';

const filesPath = 'musics';

function MusicList() {
  const auth = useSelector(state => state.firebase.auth);
  const firebase = useFirebase();

  useFirestoreConnect([
    { 
      collection: 'profiles',
      doc: auth.uid,
      subcollections: [
        {
          collection: 'musics',
        }
      ],
      storeAs: `musics-${auth.uid}`,
    },
  ]);

  const { musics } = useSelector(({ firestore }) => ({
    musics: firestore.ordered[`musics-${auth.uid}`],
  }));

  return <ListGroup>{(musics ?? []).map(item => <MusicItem key={item.id} item={item} />)}</ListGroup>;
}

export default MusicList;