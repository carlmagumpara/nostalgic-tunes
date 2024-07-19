import { useEffect, useState } from 'react';
import Dropzone from 'react-dropzone';
import { useFirebase } from 'react-redux-firebase';
import { v4 as uuidv4 } from 'uuid';
import { useSelector } from 'react-redux';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';

const filesPath = 'musics';

function MusicUploader() {
	const firebase = useFirebase();

	const onDrop = async acceptedFiles => {

		acceptedFiles.map(item => {
			jsmediatags.read(item, {
			  onSuccess: function(tag) {
			    console.log(tag);
			  },
			  onError: function(error) {
			    console.log(':(', error.type, error.info);
			  }
			});
		})

    // return firebase.uploadFiles(filesPath, acceptedFiles, filesPath);
	};

  return (
  	<>
			<Dropzone onDrop={onDrop}>
			  {({getRootProps, getInputProps}) => (
			    <section className="border p-5 text-center">
			      <div {...getRootProps()}>
			        <input {...getInputProps()} />
			        <p className="mb-0">Drag 'n' drop some files here, or click to select files</p>
			      </div>
			    </section>
			  )}
			</Dropzone>
		</>
  );
}

export default MusicUploader;