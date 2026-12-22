import partsStore from '../stores/parts';

export default {
  id: 'parts',
  icon: partsStore.icon,
  label: partsStore.label,
  hidden: true,
  render: (S: any) => partsStore.render(S)
};
