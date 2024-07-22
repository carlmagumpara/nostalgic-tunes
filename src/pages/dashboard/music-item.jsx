import { useEffect } from 'react';
import { ListGroup, Button } from 'react-bootstrap';
import { FaPlay, FaPause } from "react-icons/fa";
import { useMusicPlayer } from 'src/context/music-player';

function MusicItem({ isBigArt = false, index, item, onSelect }) {
	const { player, current, setCurrent, status, playlist, setPlaylist } = useMusicPlayer();

	const isCurrent = playlist[current]?.id === item.id;

	return (
		<ListGroup.Item 
			action  
			className={`rounded-0 d-flex justify-content-between align-items-center ${isCurrent ? 'bg-danger bg-gradient' : 'bg-white'}`}
			onClick={() => {
				if (playlist[current]?.id  === item.id) {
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
			    <h6 className={`mb-0 ${playlist[current]?.id === item.id ? 'text-white' : ''}`}>{item.title}</h6>
			    <p className={`mb-0 ${playlist[current]?.id === item.id ? 'text-white' : ''}`}>{item.artist} | {item.album}</p>
			  </div>
			</div>
			<FaPlay color={isCurrent ? '#ffffff' : undefined} />
		</ListGroup.Item>
	)
}

export default MusicItem;