import React from 'react';
import {useSortable} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import { ListGroup, Dropdown, Badge } from 'react-bootstrap';
import { FaEllipsisV, FaCross } from 'react-icons/fa';
import MusicItem from 'src/pages/dashboard/music-item';
import { useMusicPlayer } from 'src/context/music-player';

export function SortableItem(props) {
  const { playlist, current  } = useMusicPlayer();

  const isCurrent = playlist[current]?.id === props.id;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: props.id, disabled: isCurrent });
  
  const style = {
    width: '100%',
    transform: CSS.Transform.toString(transform),
    transition,
  };
  
  return (
    <>
      {isCurrent ? <h5 className="mb-3">Current</h5> : null}
      <MusicItem 
        ref={setNodeRef} 
        dndProps={{
          style,
          ...attributes,
          ...listeners
        }}
        index={props.index}
        item={props} 
        onSelect={() => alert('ey')} 
      />
      {isCurrent ? <h5 className="mb-3 mt-3">Next</h5> : null}
    </>
  );
}