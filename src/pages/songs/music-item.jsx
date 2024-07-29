import { useEffect, useState, forwardRef } from 'react';
import { ListGroup, Button } from 'react-bootstrap';
import { FaPlay, FaPause, FaCircle } from "react-icons/fa";
import { useMusicPlayer } from 'src/context/music-player';
import { Link } from 'react-router-dom';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

function MusicItem({ isBigArt = false, index = null, item, onSelect, fromPlaylist = false }) {
	const { player, current, setCurrent, status, playlist, setPlaylist, secondsToMinutes } = useMusicPlayer();
  const [disabled, setDisabled] = useState(false);
  const isCurrent = playlist[current]?.id === item.id;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ 
    id: item.id, 
    disabled: isCurrent || disabled,
    data: {
      item,
    },
  });

  const style = {
    width: '100%',
    transform: CSS.Transform.toString(transform),
    transition,
  };

	const action = () => {
		if (playlist[current]?.id  === item.id) {
			if (status === 'Playing') {
				player?.audio.current.pause();
			} else {
				player?.audio.current.play();
			}
		} else {
			if (index !== null) {
        onSelect(item, index);
      }
		}
	};

	return (
    <>
      {(isCurrent && fromPlaylist) ? <h5 className="mb-3">Current</h5> : null}
			<ListGroup.Item 
				style={style}
				ref={setNodeRef}
				{...attributes}
				{...listeners}
				className={`d-flex justify-content-between align-items-center ${isCurrent ? '' : ''}`}
			>
				<div className="d-flex">
				  <div className="flex-shrink-0">
				    <img style={{ width: 40 }} src={item.picture} alt={item.title} className="rounded border" />
				  </div>
				  <div className="flex-grow-1 ms-3">
				    <h6 className={`mb-0 small ${playlist[current]?.id === item.id ? '' : ''}`}>{item.title}</h6>
				    <p 
              onMouseEnter={() => setDisabled(true)}
              onMouseLeave={() => setDisabled(false)}
              className={`mb-0 small text-secondary ${playlist[current]?.id === item.id ? '' : ''}`}
            >
				    	<Link to={`/search/artist/${encodeURIComponent(item.artist)}`}>{item.artist}</Link>
				    	{' '}|{' '} 
				    	<Link to={`/search/album/${encodeURIComponent(item.album)}`}>{item.album}</Link>
				   	</p>
				  </div>
				</div>
				<div
					as="button"
					onClick={action} 
          onMouseEnter={() => setDisabled(true)}
          onMouseLeave={() => setDisabled(false)}
				>
					{(status === 'Playing' && isCurrent) ? (
						<FaPause
							size={23} 
						/>
					) : (
						<FaPlay 
							size={23} 
						/>
					)}
				</div>
			</ListGroup.Item>
      {(isCurrent && fromPlaylist) ? <h5 className="mb-3 mt-3">Next</h5> : null}
    </>
	)
}

export default MusicItem;