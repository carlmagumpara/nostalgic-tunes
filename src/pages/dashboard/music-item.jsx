import { useEffect } from 'react';

// import jsmediatags from 'jsmediatags'

function MusicItem({ url }) {

	useEffect(() => {

		// jsmediatags.Config.setDisallowedXhrHeaders(['If-Modified-Since', 'Range']);

		// jsmediatags.read("https://www.learningcontainer.com/download/sample-mp3-file/?wpdmdl=1676&refresh=62dff4e924c561658844393", {
		//   onSuccess: function(tag) {
		//     console.log(tag);
		//   },
		//   onError: function(error) {
		//     console.log(error);
		//   }
		// });

		// jsmediatags.read(url, {
		//   onSuccess: function(tag) {
		//     console.log(tag);
		//   },
		//   onError: function(error) {
		//     console.log(':(', error);
		//   }
		// });

	})

	return <p>{url}</p>
}

export default MusicItem;