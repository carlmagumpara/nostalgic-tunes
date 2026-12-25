import { useEffect, useState } from 'react';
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

function Playlist({ data = [], onIndexChanged = null, onRemove = null, onPlay = null, removeLabel }) {
  const { playAt } = useMusicPlayer();
  const [items, setItems] = useState(data);
  const [activeItem, setActiveItem] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    setItems(data);
  }, [data]);

  const handleDragEnd = event => {
    const { active, over } = event;
    setActiveItem(null);

    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex(item => item.id === active.id);
    const newIndex = items.findIndex(item => item.id === over.id);

    if (oldIndex < 0 || newIndex < 0) return;

    const updated = arrayMove(items, oldIndex, newIndex);
    setItems(updated);
    onIndexChanged?.(updated);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      onDragStart={event => setActiveItem(event.active.data.current?.item || null)}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-1">
          {items.map((item, index) => (
            <MusicItem
              key={item.id}
              index={index}
              item={item}
              fromPlaylist
              removeLabel={removeLabel}
              onSelect={(selected, position) => (onPlay ? onPlay(position) : playAt(position))}
              onRemove={onRemove ? () => onRemove(item.id) : null}
            />
          ))}
        </div>
        <DragOverlay>
          {activeItem ? (
            <div className="rounded-xl bg-ink-800">
              <MusicItem item={activeItem} fromPlaylist />
            </div>
          ) : null}
        </DragOverlay>
      </SortableContext>
    </DndContext>
  );
}

export default Playlist;
