import { useState, useEffect } from 'react';
import { Container } from 'react-bootstrap';
import MusicUploader from './music-uploader';
import MusicList from './music-list';

function Index() {
  return (
    <>
      <MusicUploader />
      <MusicList />
    </>
  );
}

export default Index;