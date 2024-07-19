import { useEffect } from 'react';
import { ListGroup, Button } from 'react-bootstrap';
import { FaPlay, FaPause } from "react-icons/fa";

import { useMusicPlayer } from 'src/context/music-player';

function MusicItem({ item }) {
	const {  player, playlist, setPlaylist } = useMusicPlayer();

	return (
		<ListGroup.Item className="d-flex justify-content-between align-items-center">
			<div className="d-flex mb-3">
			  <div className="flex-shrink-0">
			    <img style={{ width: 80 }} src={item.pictureBase64} alt="..." />
			  </div>
			  <div className="flex-grow-1 ms-3">
			    <h5>{item.title}</h5>
			    <p className="mb-0">{item.album}</p>
			    <p className="mb-0">{item.artist}</p>
			  </div>
			</div>
			<Button
				className="rounded-circle"
				style={{ width: 50, height: 50 }}
				onClick={() => {
					if (playlist?.current?.id === item.id) {
						// Pause

						console.log( player.current );

						
					} else {
						setPlaylist(prevState => ({
							...prevState,
							current: item,
						}));
					}
				}}
			>
				{playlist?.current?.id === item.id ? <FaPause /> : <FaPlay />}
			</Button>
		</ListGroup.Item>
	)
}

export default MusicItem;