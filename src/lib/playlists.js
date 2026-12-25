export const moveItem = (list, fromIndex, toIndex) => {
  const next = [...list];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
};

export const addUnique = (ids, incoming) => [
  ...ids,
  ...incoming.filter((id, index) => !ids.includes(id) && incoming.indexOf(id) === index),
];

export const removeId = (ids, id) => ids.filter(item => item !== id);
