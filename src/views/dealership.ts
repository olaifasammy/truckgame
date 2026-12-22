import dealershipStore from '../stores/dealership';

export default {
  id: 'dealership',
  icon: dealershipStore.icon,
  label: dealershipStore.label,
  hidden: true,
  render: (S: any) => dealershipStore.render(S)
};
