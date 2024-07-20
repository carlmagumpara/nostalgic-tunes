import { useEffect, useState } from 'react';
import Dropzone from 'react-dropzone';
import { useFirebase, useFirestore } from 'react-redux-firebase';
import { v4 as uuidv4 } from 'uuid';
import { useSelector } from 'react-redux';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';
import { Buffer } from 'buffer';
import moment from 'moment';

function MusicUploader() {
  const auth = useSelector(state => state.firebase.auth);
	const firebase = useFirebase();
	const firestore = useFirestore();
	const filesPath = `musics/${auth?.uid}`;
	const onDrop = async acceptedFiles => {
		acceptedFiles.map(file => {
			jsmediatags.read(file, {
			  onSuccess: ({ tags: { picture, title, album, artist } }) => {
			  	const pictureBase64 = `data:${picture.format};base64,${Buffer.from(picture.data).toString("base64")}`;
					firebase.uploadFile(filesPath, file, filesPath, {
				    metadataFactory: async (uploadRes, firebase, metadata, downloadURL) => {
					    await firestore.collection('profiles').doc(auth.uid).collection('musics').add({
					    	title: title ?? 'Unknown', 
					    	album: album ?? 'Unknown', 
					    	artist: artist ?? 'Unknown', 
					    	pictureBase64,
					    	fileUrl: downloadURL,
					      created_at: moment().toDate().getTime(),
					      updated_at: moment().toDate().getTime(),
					    });

				      return {
				      	fileUrl: downloadURL 
				      }
				    },
					})
			  },
			  onError: (error) => {
			    console.log(':(', error.type, error.info);
			  }
			});
		})
	};

  return (
  	<div className="mb-5 bg-white">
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
		</div>
  );
}

export default MusicUploader;