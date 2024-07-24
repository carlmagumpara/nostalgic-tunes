import { useEffect, forwardRef } from 'react';
import { ListGroup, Button } from 'react-bootstrap';
import { FaPlay, FaPause, FaCircle } from "react-icons/fa";
import { useMusicPlayer } from 'src/context/music-player';

const MusicItem = forwardRef(function MusicItem({ isBigArt = false, index, item, onSelect, dndProps }, ref) {
	const { player, current, setCurrent, status, playlist, setPlaylist } = useMusicPlayer();

	const isCurrent = playlist[current]?.id === item.id;

	const secondsToMinutes = (seconds) => {
		const minutes = Math.floor(parseFloat(seconds) / 60);
		const remainingSeconds = Math.round(parseFloat(seconds) % 60);
		return `${minutes}:${remainingSeconds}`;
	};

	const action = () => {
		if (playlist[current]?.id  === item.id) {
			if (status === 'Playing') {
				player?.audio.current.pause();
			} else {
				player?.audio.current.play();
			}
		} else {
			onSelect(item, index);
		}
	};

	return (
		<ListGroup.Item 
			{...dndProps}
			ref={ref}
			className={`rounded-0 d-flex justify-content-between align-items-center ${isCurrent ? 'bg-primary bg-gradient' : 'bg-white'}`}
		>
			<div className="d-flex">
			  <div className="flex-shrink-0">
			    <img style={{ width: 40 }} src={item.picture} alt="..." />
			  </div>
			  <div className="flex-grow-1 ms-3">
			    <h6 className={`mb-0 small ${playlist[current]?.id === item.id ? 'text-white' : ''}`}>{item.title}</h6>
			    <p className={`mb-0 small text-secondary ${playlist[current]?.id === item.id ? 'text-white' : ''}`}>{item.artist} | {item.album} | {secondsToMinutes(item.duration)}</p>
			  </div>
			</div>
			<div
				as="button"
				onClick={action} 
			>
				{(status === 'Playing' && isCurrent) ? (
					<FaPause 
						color="#ffffff"
						size={23} 
					/>
				) : (
					<FaPlay 
						size={23} 
					/>
				)}
			</div>
		</ListGroup.Item>
	)
});

export default MusicItem;