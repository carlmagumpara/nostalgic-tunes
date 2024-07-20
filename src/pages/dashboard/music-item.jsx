import { useEffect } from 'react';
import { ListGroup, Button } from 'react-bootstrap';
import { FaPlay, FaPause } from "react-icons/fa";
import { useMusicPlayer } from 'src/context/music-player';

function MusicItem({ index, item, onSelect }) {
	const { player, current, setCurrent, status, playlist, setPlaylist } = useMusicPlayer();

	return (
		<ListGroup.Item 
			action  
			className={`rounded-0 d-flex justify-content-between align-items-center ${playlist[current]?.id === item.id ? 'bg-danger bg-gradient' : 'bg-white'}`}
			onClick={() => {
				if (current?.id === item.id) {
					if (status === 'Playing') {
						player.current.audio.current.pause();
					} else {
						player.current.audio.current.play();
					}
				} else {
					onSelect(item, index);
				}
			}}
		>
			<div className="d-flex">
			  <div className="flex-shrink-0">
			    <img style={{ width: 40 }} src={item.pictureBase64} alt="..." />
			  </div>
			  <div className="flex-grow-1 ms-3">
			    <h6 className="mb-0">{item.title}</h6>
			    <p className="mb-0">{item.artist} | {item.album}</p>
			  </div>
			</div>
			<FaPlay />
		</ListGroup.Item>
	)
}

export default MusicItem;