import trailersStore from '../stores/trailers';

export default {
  id: 'trailers',
  icon: trailersStore.icon,
  label: trailersStore.label,
  hidden: true,
  render: (S: any) => trailersStore.render(S)
};
