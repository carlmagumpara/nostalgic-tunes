import React, {useState} from 'react';
import {
  DndContext, 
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
import { SortableItem } from './SortableItem';
import { useMusicPlayer } from 'src/context/music-player';

function App({ data = [], disabled, onIndeChanged = () => {} }) {
  const { current } = useMusicPlayer();
  const [items, setItems] = useState(data);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  return (
    <DndContext 
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext 
        items={items}
        strategy={verticalListSortingStrategy}
      >
        {items.map((item, index) => index >= current ? <SortableItem key={item.id} index={index} {...item} /> : null)}
      </SortableContext>
    </DndContext>
  );
  
  function handleDragEnd(event) {
    const {active, over} = event;
    
    if (active.id !== over.id) {
      setItems((items) => {
        // const oldIndex = items.indexOf(active.id);
        const oldIndex = items.findIndex(item => item.id === active.id);
        // const newIndex = items.indexOf(over.id);
        const newIndex = items.findIndex(item => item.id === over.id);
        
        onIndeChanged(arrayMove(items, oldIndex, newIndex));

        return arrayMove(items, oldIndex, newIndex);
      });
    }
  }
}

export default App;