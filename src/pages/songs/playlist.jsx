import React, { useState } from 'react';
import { ListGroup } from 'react-bootstrap';
import {
  DndContext, 
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useMusicPlayer } from 'src/context/music-player';
import MusicItem from './music-item';

function App({ data = [], disabled, onIndexChanged = null }) {
  const { current, setCurrent } = useMusicPlayer();
  const [items, setItems] = useState(data);

  const [active_item, setActiveItem] = useState(null);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
  
  const handleDragEnd = event => {
    const { active, over } = event;
     
    setActiveItem(null);
    if (active.id !== over.id) {
      setItems((items) => {
        const oldIndex = items.findIndex(item => item.id === active.id);
        const newIndex = items.findIndex(item => item.id === over.id);
        
        if (onIndexChanged) {
          onIndexChanged(arrayMove(items, oldIndex, newIndex));
        }

        return arrayMove(items, oldIndex, newIndex);
      });
    }
  }

  const handleDragStart = event => setActiveItem(event.active.data.current.item);

  const onSelect = (item, index) => {
    setCurrent(index);
  };

  return (
    <DndContext 
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      onDragStart={handleDragStart}
    >
      <SortableContext 
        items={items}
        strategy={verticalListSortingStrategy}
      >
        <ListGroup 
          className="mb-5"
        >
          {items.map((item, index) => index >= current ? (
            <MusicItem
              key={item.id} 
              index={index} 
              item={item}
              fromPlaylist={true}
              onSelect={onSelect}
            />
          ) : null)}
          <DragOverlay>
            {active_item ? (
              <MusicItem
                item={active_item} 
                fromPlaylist={true}
              /> 
            ): null}
          </DragOverlay>
        </ListGroup>
      </SortableContext>
    </DndContext>
  );
}

export default App;