import { ic } from '../../../core/icons';
import { action, toast } from '../../../core/ui';
import { refresh, set } from '../../../core/store';
import { getGoldMarketData } from '../../../domain/finance/banking';
import { getCryptoMarketData, setActiveCryptoStoreRef, resolveCryptoAsset } from '../../../domain/finance/markets/crypto';
import {
  applyWhaleMarketImpact,
  setCryptoProtection,
  stakeCryptoAsset,
  unstakeCryptoAsset,
  addCryptoPriceAlert,
  removeCryptoPriceAlert
} from '../../../domain/finance/markets/crypto-automation';
import { recordCryptoPurchase, recordCryptoSale } from '../../../domain/finance/markets/cost-basis';
import {
  MINING_RIG_TYPES,
  MINING_ADDITIONS,
  getSubscriptionCost,
  getSubstationUpgradeCost,
  getSubstationPowerKw,
  calculateMiningStats,
  getVipLevel,
  MiningSubscription,
  formatCryptoQty
} from '../../../domain/finance/markets/mining';

if (!(window as any).selectedCryptoAsset) (window as any).selectedCryptoAsset = 'btc';
if (!(window as any).miningTargetCoin) (window as any).miningTargetCoin = 'btc';
if (!(window as any).miningSelectedDuration) (window as any).miningSelectedDuration = 7;

action('select-crypto-asset', d => {
  (window as any).selectedCryptoAsset = (d as any).id;
  refresh();
});

action('select-mining-coin', d => {
  (window as any).miningTargetCoin = (d as any).id;
  refresh();
});

action('select-mining-duration', d => {
  (window as any).miningSelectedDuration = +(d as any).days || 7;
  refresh();
});

action('crypto-buy-usd', d => {
  const assetId = (d as any).id || (window as any).selectedCryptoAsset || 'btc';
  let usdAmount = +(d as any).amount || 0;

  if (!usdAmount || usdAmount <= 0) {
    const inputEl = document.getElementById('crypto-buy-amount-input') as HTMLInputElement | null;
    if (inputEl && inputEl.value) {
      usdAmount = parseFloat(inputEl.value);
    }
  }

  set(S => {
    if (!usdAmount || isNaN(usdAmount) || usdAmount <= 0) {
      return toast('Enter a valid purchase amount (e.g. 1200)', 'err');
    }
    if (S.money < usdAmount) {
      return toast(`Insufficient liquidity ($${S.money.toLocaleString()} available)`, 'err');
    }

    const marketData = getCryptoMarketData(assetId);
    if (!marketData) return;

    const cryptoQty = usdAmount / marketData.buyPrice;
    S.money -= usdAmount;

    recordCryptoPurchase(S, assetId, cryptoQty, marketData.buyPrice);
    applyWhaleMarketImpact(S, assetId, usdAmount, 'buy');
    setActiveCryptoStoreRef(S);

    const formattedQty = cryptoQty < 1 ? cryptoQty.toFixed(4) : cryptoQty.toFixed(2);
    const costPerToken = marketData.buyPrice.toLocaleString(undefined, { maximumFractionDigits: 2 });
    toast(`Purchased ${formattedQty} ${marketData.symbol} at $${costPerToken}/token ($${usdAmount.toLocaleString()})`, 'success');
  });
});

action('crypto-sell-custom', d => {
  const assetId = (d as any).id || (window as any).selectedCryptoAsset || 'btc';
  let usdAmount = +(d as any).amount || 0;

  if (!usdAmount || usdAmount <= 0) {
    const inputEl = document.getElementById('crypto-sell-amount-input') as HTMLInputElement | null;
    if (inputEl && inputEl.value) {
      usdAmount = parseFloat(inputEl.value);
    }
  }

  set(S => {
    if (!S.cryptoHoldings || !S.cryptoHoldings[assetId] || S.cryptoHoldings[assetId] <= 0) {
      return toast('No holdings available to sell', 'err');
    }

    const currentQty = S.cryptoHoldings[assetId];
    const marketData = getCryptoMarketData(assetId);
    if (!marketData) return;

    if (!usdAmount || isNaN(usdAmount) || usdAmount <= 0) {
      return toast('Enter a valid USD amount to sell (e.g. 356)', 'err');
    }

    const qtyToSell = usdAmount / marketData.sellPrice;
    if (qtyToSell > currentQty + 0.000001) {
      const maxUsd = Math.floor(currentQty * marketData.sellPrice);
      return toast(`Sell amount exceeds holding. Maximum available: $${maxUsd.toLocaleString()}`, 'err');
    }

    const actualQtyToSell = Math.min(qtyToSell, currentQty);
    const saleResult = recordCryptoSale(S, assetId, actualQtyToSell, marketData.sellPrice);
    S.money += saleResult.revenue;
    applyWhaleMarketImpact(S, assetId, saleResult.revenue, 'sell');
    setActiveCryptoStoreRef(S);

    const formattedQty = actualQtyToSell < 1 ? actualQtyToSell.toFixed(4) : actualQtyToSell.toFixed(2);
    const pnlSign = saleResult.realizedPnl >= 0 ? '+' : '';
    const pnlStr = `${pnlSign}$${Math.round(saleResult.realizedPnl).toLocaleString()} (${pnlSign}${saleResult.realizedPnlPct.toFixed(2)}%)`;
    const toastType = saleResult.realizedPnl >= 0 ? 'success' : 'info';
    toast(`Sold ${formattedQty} ${marketData.symbol} for $${Math.round(saleResult.revenue).toLocaleString()} · P&L: ${pnlStr}`, toastType);
  });
});

action('crypto-sell-pct', d => {
  const assetId = (d as any).id || (window as any).selectedCryptoAsset || 'btc';
  const pct = +(d as any).pct || 100;

  set(S => {
    if (!S.cryptoHoldings || !S.cryptoHoldings[assetId] || S.cryptoHoldings[assetId] <= 0) {
      return toast('No holdings available to sell', 'err');
    }

    const currentQty = S.cryptoHoldings[assetId];
    const qtyToSell = currentQty * (pct / 100);
    const marketData = getCryptoMarketData(assetId);
    if (!marketData || qtyToSell <= 0) return;

    const saleResult = recordCryptoSale(S, assetId, qtyToSell, marketData.sellPrice);
    S.money += saleResult.revenue;

    const formattedQty = qtyToSell < 1 ? qtyToSell.toFixed(4) : qtyToSell.toFixed(2);
    const pnlSign = saleResult.realizedPnl >= 0 ? '+' : '';
    const pnlStr = `${pnlSign}$${Math.round(saleResult.realizedPnl).toLocaleString()} (${pnlSign}${saleResult.realizedPnlPct.toFixed(2)}%)`;
    const toastType = saleResult.realizedPnl >= 0 ? 'success' : 'info';
    toast(`Sold ${formattedQty} ${marketData.symbol} for $${Math.round(saleResult.revenue).toLocaleString()} · P&L: ${pnlStr}`, toastType);
  });
});

action('subscribe-mining-contract', d => {
  const typeId = (d as any).typeId;
  const targetAssetId = (d as any).coin || (window as any).miningTargetCoin || 'btc';
  const durationDays = +(d as any).duration || (window as any).miningSelectedDuration || 7;

  const rigDef = MINING_RIG_TYPES.find(t => t.id === typeId);
  if (!rigDef) return;

  set(S => {
    if (!S.mining) S.mining = { substationLevel: 0, subscriptions: [], upgrades: {}, pendingYield: {} };
    if (!S.mining.subscriptions) S.mining.subscriptions = [];

    const stats = calculateMiningStats(S);
    const playerVip = getVipLevel(S);
    const userCoins = S.coins || 0;
    const costs = getSubscriptionCost(typeId, durationDays);

    if (playerVip < rigDef.requiredVipLevel) {
      return toast(`VIP Rank ${rigDef.requiredVipLevel}+ required (Your rank: VIP ${playerVip})`, 'err');
    }
    if (S.money < costs.cashCost) {
      return toast(`Insufficient cash ($${costs.cashCost.toLocaleString()} required)`, 'err');
    }
    if (userCoins < costs.bondsCost) {
      return toast(`Insufficient Fleet Bonds (${costs.bondsCost} FLB required)`, 'err');
    }
    if (stats.usedPowerKw + rigDef.powerKw > stats.currentPowerKw) {
      return toast(`Power Substation overload! Upgrade power capacity first (${stats.usedPowerKw + rigDef.powerKw}kW needed)`, 'err');
    }

    S.money -= costs.cashCost;
    S.coins = userCoins - costs.bondsCost;

    const now = Date.now();
    const expiresAt = now + durationDays * 24 * 60 * 60 * 1000;

    const newSub: MiningSubscription = {
      id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      typeId,
      targetAssetId,
      startedAt: now,
      expiresAt,
      durationDays,
      cashPaid: costs.cashCost,
      bondsPaid: costs.bondsCost,
      active: true
    };

    S.mining.subscriptions.push(newSub);
    toast(`Started ${durationDays}-Day Hosting for ${targetAssetId.toUpperCase()}! (-$${costs.cashCost.toLocaleString()} & -${costs.bondsCost} FLB)`, 'success');
  });
});

action('buy-mining-addition', d => {
  const additionId = (d as any).id;
  const additionDef = MINING_ADDITIONS.find(a => a.id === additionId);
  if (!additionDef) return;

  set(S => {
    if (!S.mining) S.mining = { substationLevel: 0, subscriptions: [], upgrades: {}, pendingYield: {} };
    if (!S.mining.upgrades) S.mining.upgrades = {};

    if (S.mining.upgrades[additionId]) return toast('System Addition already installed', 'info');

    const playerVip = getVipLevel(S);
    const userCoins = S.coins || 0;

    if (playerVip < additionDef.requiredVipLevel) {
      return toast(`VIP Rank ${additionDef.requiredVipLevel}+ required`, 'err');
    }
    if (S.money < additionDef.cashCost) {
      return toast(`Insufficient cash ($${additionDef.cashCost.toLocaleString()} required)`, 'err');
    }
    if (userCoins < additionDef.bondsCost) {
      return toast(`Insufficient Fleet Bonds (${additionDef.bondsCost} FLB required)`, 'err');
    }

    S.money -= additionDef.cashCost;
    S.coins = userCoins - additionDef.bondsCost;
    S.mining.upgrades[additionId] = true;

    toast(`Installed ${additionDef.name}! (-$${additionDef.cashCost.toLocaleString()} & -${additionDef.bondsCost} FLB)`, 'success');
  });
});

action('cancel-mining-sub', d => {
  const subId = (d as any).id;
  set(S => {
    if (!S.mining || !S.mining.subscriptions) return;
    const sub = S.mining.subscriptions.find((s: any) => s.id === subId);
    if (sub) {
      sub.active = false;
      toast(`Mining Subscription ${subId.substring(0, 8)} terminated`, 'info');
    }
  });
});

action('upgrade-substation', () => {
  set(S => {
    if (!S.mining) S.mining = { substationLevel: 0, subscriptions: [], upgrades: {}, pendingYield: {} };
    const currentLvl = S.mining.substationLevel || 0;
    const cost = getSubstationUpgradeCost(currentLvl);
    const userCoins = S.coins || 0;

    if (S.money < cost.cashCost || userCoins < cost.bondsCost) {
      return toast(`Upgrade requires $${cost.cashCost.toLocaleString()} & ${cost.bondsCost} FLB`, 'err');
    }

    S.money -= cost.cashCost;
    S.coins = userCoins - cost.bondsCost;
    S.mining.substationLevel = currentLvl + 1;
    const newKw = getSubstationPowerKw(S.mining.substationLevel);

    toast(`Substation Upgraded to Lvl ${S.mining.substationLevel}! Max Power: ${newKw} kW`, 'success');
  });
});

action('withdraw-flb-to-bonds', d => {
  let rawQty = +(d as any)?.qty || 0;

  if (!rawQty || rawQty <= 0) {
    const inputId = (d as any)?.inputId || 'flb-withdraw-input';
    const inputEl =
      (document.getElementById(inputId) as HTMLInputElement | null) ||
      (document.getElementById('flb-withdraw-input') as HTMLInputElement | null) ||
      (document.getElementById('flb-withdraw-input-term') as HTMLInputElement | null);
    if (inputEl && inputEl.value) {
      rawQty = parseFloat(inputEl.value);
    }
  }

  set(S => {
    const cryptoFlb = (S.cryptoHoldings && S.cryptoHoldings['flb']) || 0;
    if (cryptoFlb <= 0) return toast('No FLB in Crypto Wallet to withdraw', 'err');

    const amount = rawQty > 0 ? Math.min(rawQty, cryptoFlb) : cryptoFlb;
    if (amount <= 0 || isNaN(amount)) return toast('Enter a valid FLB quantity to withdraw', 'err');

    S.cryptoHoldings['flb'] -= amount;
    if (S.cryptoHoldings['flb'] <= 0.000001) delete S.cryptoHoldings['flb'];
    S.coins = (S.coins || 0) + amount;

    const fmtAmt = amount < 1 ? amount.toFixed(4) : amount.toFixed(2);
    toast(`Transferred ${fmtAmt} FLB from Crypto Wallet to Company Bond Balance!`, 'success');
  });
});

action('deposit-bonds-to-crypto', d => {
  let rawQty = +(d as any)?.qty || 0;

  if (!rawQty || rawQty <= 0) {
    const inputEl = document.getElementById('flb-deposit-input') as HTMLInputElement | null;
    if (inputEl && inputEl.value) {
      rawQty = parseFloat(inputEl.value);
    }
  }

  set(S => {
    const userCoins = S.coins || 0;
    if (userCoins <= 0) return toast('No liquid FLB in Company Bond Balance to deposit', 'err');

    const amount = rawQty > 0 ? Math.min(rawQty, userCoins) : userCoins;
    if (amount <= 0 || isNaN(amount)) return toast('Enter a valid FLB quantity to deposit', 'err');

    S.coins -= amount;
    if (!S.cryptoHoldings) S.cryptoHoldings = {};
    S.cryptoHoldings['flb'] = (S.cryptoHoldings['flb'] || 0) + amount;

    const fmtAmt = amount < 1 ? amount.toFixed(4) : amount.toFixed(2);
    toast(`Deposited ${fmtAmt} FLB from Company Bond Balance into Crypto Wallet!`, 'info');
  });
});

action('claim-mining-rewards', () => {
  set(S => {
    if (!S.mining || !S.mining.pendingYield) return toast('No mined rewards to claim', 'err');

    let claimedCount = 0;
    if (!S.cryptoHoldings) S.cryptoHoldings = {};
    const claimedList: string[] = [];

    for (const [assetId, qty] of Object.entries(S.mining.pendingYield)) {
      const amount = qty as number;
      if (amount > 0) {
        S.cryptoHoldings[assetId] = (S.cryptoHoldings[assetId] || 0) + amount;
        S.mining.pendingYield[assetId] = 0;

        const asset = resolveCryptoAsset(assetId);
        const symbol = asset ? asset.symbol : assetId.toUpperCase();
        const formatted = amount < 1 ? amount.toFixed(4) : amount.toFixed(2);
        claimedList.push(`${formatted} ${symbol}`);
        claimedCount++;
      }
    }

    if (claimedCount === 0) return toast('No pending crypto yields to claim yet', 'info');
    toast(`Claimed Mined Crypto: ${claimedList.join(', ')} added to your Crypto Wallet!`, 'success');
  });
});

action('stake-flb', d => {
  const qty = Math.max(1, +(d as any).qty || 1);
  set(S => {
    const userCoins = S.coins || 0;
    if (userCoins < qty) return toast(`Insufficient Fleet Bonds (${qty} FLB required to stake)`, 'err');
    S.coins = userCoins - qty;
    S.stakedBonds = (S.stakedBonds || 0) + qty;
    toast(`Staked ${qty} FLB into Corporate Treasury Pool!`, 'success');
  });
});

action('unstake-flb', d => {
  const qty = Math.max(0.0001, +(d as any).qty || 1);
  set(S => {
    const staked = S.stakedBonds || 0;
    const actualQty = Math.min(staked, qty);
    if (staked <= 0 || actualQty <= 0) return toast('No staked FLB available to unstake', 'err');
    S.stakedBonds = Math.max(0, staked - actualQty);
    S.coins = (S.coins || 0) + actualQty;
    toast(`Unstaked ${formatCryptoQty(actualQty)} FLB back to available liquid reserves`, 'info');
  });
});

action('finance-tab', d => {
  (window as any).financeTab = (d as any).tab;
  refresh();
});

action('exchange-buy-gold', d => {
  let qty = +(d as any).qty;
  if (isNaN(qty) || qty <= 0) {
    const input = document.getElementById('flb-buy-qty-input') as HTMLInputElement | null;
    qty = input ? parseFloat(input.value) : 1;
  }
  if (isNaN(qty) || qty <= 0) return toast('Enter a valid FLB quantity', 'err');

  set(S => {
    const market = getGoldMarketData(S);
    const totalCost = market.buyPrice * qty;
    if (S.money < totalCost) return toast(`Insufficient liquidity. Need $${Math.round(totalCost).toLocaleString()}`, 'err');
    S.money -= totalCost;
    S.coins = (S.coins || 0) + qty;
    toast(`Currency Exchange: Acquired ${qty} Fleet Bonds (${formatCryptoQty(qty)} FLB)`, 'success');
  });
});

action('exchange-sell-gold', d => {
  let qty = +(d as any).qty;
  if (isNaN(qty) || qty <= 0) {
    const input = document.getElementById('flb-sell-qty-input') as HTMLInputElement | null;
    qty = input ? parseFloat(input.value) : 1;
  }
  if (isNaN(qty) || qty <= 0) return toast('Enter a valid FLB quantity', 'err');

  set(S => {
    const userCoins = S.coins || 0;
    if (userCoins < qty) return toast(`Insufficient Fleet Bond reserves (${formatCryptoQty(userCoins)} FLB available)`, 'err');
    const market = getGoldMarketData(S);
    const totalCredit = market.sellPrice * qty;
    S.coins -= qty;
    S.money += totalCredit;
    toast(`Liquidation Complete: Sold ${qty} Fleet Bonds for +$${Math.round(totalCredit).toLocaleString()}`, 'info');
  });
});

action('set-mining-tuning', d => {
  const profile = (d as any).profile || 'balanced';
  set(S => {
    if (!S.mining) S.mining = { substationLevel: 0, subscriptions: [], upgrades: {}, pendingYield: {} };
    S.mining.tuning = profile;
    toast(`Mining Tuning Profile set to ${profile.toUpperCase()}`, 'info');
  });
});

action('crypto-sub-tab', d => {
  (window as any).cryptoSubTab = (d as any).tab || 'spot';
  refresh();
});

action('crypto-trade-side', d => {
  (window as any).cryptoTradeSide = (d as any).side === 'sell' ? 'sell' : 'buy';
  refresh();
});

action('open-ai-dispatch', () => {
  set(S => { S.tab = 'dispatch'; });
  refresh();
});

action('set-crypto-protection', d => {
  const assetId = (d as any).id || (window as any).selectedCryptoAsset || 'btc';
  const slEl = document.getElementById('crypto-sl-input') as HTMLInputElement | null;
  const tpEl = document.getElementById('crypto-tp-input') as HTMLInputElement | null;
  const sl = slEl && slEl.value ? parseFloat(slEl.value) : undefined;
  const tp = tpEl && tpEl.value ? parseFloat(tpEl.value) : undefined;
  set(S => {
    setCryptoProtection(S, assetId, sl, tp);
  });
  toast('Position Guard targets updated.', 'success');
  refresh();
});

action('clear-crypto-protection', d => {
  const assetId = (d as any).id || (window as any).selectedCryptoAsset || 'btc';
  set(S => {
    setCryptoProtection(S, assetId, undefined, undefined);
  });
  toast('Position Guard cleared.', 'info');
  refresh();
});

action('stake-crypto', d => {
  const assetId = (d as any).id || (window as any).selectedCryptoAsset || 'btc';
  set(S => {
    const bal = (S.cryptoHoldings && S.cryptoHoldings[assetId]) || 0;
    if (bal > 0) stakeCryptoAsset(S, assetId, bal * 0.5);
  });
  refresh();
});

action('unstake-crypto', d => {
  const assetId = (d as any).id || (window as any).selectedCryptoAsset || 'btc';
  set(S => {
    const staked = (S.cryptoStaked && S.cryptoStaked[assetId]) || 0;
    if (staked > 0) unstakeCryptoAsset(S, assetId, staked);
  });
  refresh();
});

action('add-crypto-alert', d => {
  const assetId = (d as any).id || (window as any).selectedCryptoAsset || 'btc';
  const dir = ((d as any).dir === 'below' ? 'below' : 'above') as 'above' | 'below';
  const input = document.getElementById('crypto-alert-price-input') as HTMLInputElement | null;
  const target = input && input.value ? parseFloat(input.value) : 0;
  if (!target || isNaN(target) || target <= 0) {
    return toast('Enter a valid target price first.', 'err');
  }
  set(S => {
    addCryptoPriceAlert(S, assetId, target, dir);
  });
  refresh();
});

action('remove-crypto-alert', d => {
  const id = +(d as any).id;
  set(S => {
    removeCryptoPriceAlert(S, id);
  });
  refresh();
});

export function renderFinanceNav(activeTab: string) {
  const isLoansActive = activeTab === 'loans' || activeTab === 'banking';
  const tabs = [
    { id: 'treasury', label: 'Treasury', icon: 'activity', active: activeTab === 'treasury' },
    { id: 'loans', label: 'Credit', icon: 'shield', active: isLoansActive },
    { id: 'exchange', label: 'Markets', icon: 'up', active: activeTab === 'exchange' },
    { id: 'insurance', label: 'Risk', icon: 'award', active: activeTab === 'insurance' }
  ];

  return `
    <nav aria-label="Account Office sections" class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0e1627] border border-slate-800">
      ${tabs.map(t => `
        <button
          type="button"
          data-act="finance-tab"
          data-tab="${t.id}"
          class="min-h-[42px] px-2 rounded-lg flex items-center justify-center gap-1.5 text-[12px] font-bold whitespace-nowrap cursor-pointer transition-all ${t.active ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'}"
        >
          <span class="text-[13px] shrink-0">${ic(t.icon)}</span>
          <span>${t.label}</span>
        </button>
      `).join('')}
    </nav>
  `;
}
