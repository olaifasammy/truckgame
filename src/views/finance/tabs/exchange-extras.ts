import { getCryptoMarketData } from '../../../domain/finance/markets/crypto';
import { getCryptoMarketNewsWire } from '../../../domain/finance/markets/crypto-news';
import { STAKABLE_CRYPTO_APYS } from '../../../domain/finance/markets/crypto-automation';

export function renderExchangeExtras(S: any, assetData: any): string {
  const news = getCryptoMarketNewsWire(S);
  const holdings = (S.cryptoHoldings && S.cryptoHoldings[assetData.id]) || 0;
  const stakedQty = (S.cryptoStaked && S.cryptoStaked[assetData.id]) || 0;
  const apy = STAKABLE_CRYPTO_APYS[assetData.id];
  const protection = S.cryptoProtections?.[assetData.id];
  const alerts = Array.isArray(S.cryptoAlerts) ? S.cryptoAlerts : [];

  return `
    <!-- 📰 LIVE MARKET NEWS WIRE -->
    <div style="background:linear-gradient(135deg, var(--s1) 0%, var(--s2) 100%); border:1px solid rgba(255,215,0,0.32); border-left:4px solid var(--gold); border-radius:12px; padding:14px; box-shadow:var(--shadow-sm);">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <span style="font-size:11px; font-weight:900; color:var(--gold); text-transform:uppercase; letter-spacing:0.6px;">📰 LIVE MARKET NEWS WIRE</span>
        <span style="display:inline-flex; align-items:center; gap:5px; font-size:8.5px; font-weight:800; font-family:var(--font-mono); color:var(--grn); background:rgba(5,150,105,0.1); border:1px solid rgba(5,150,105,0.28); padding:2px 8px; border-radius:999px;">
          <span style="width:6px; height:6px; border-radius:50%; background:var(--grn); display:inline-block;"></span>
          STREAMING
        </span>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${news.map(item => {
          const badgeColor =
            item.tone === 'bull' ? 'var(--grn)' :
            item.tone === 'bear' ? 'var(--red)' :
            item.tone === 'warn' ? '#d97706' : 'var(--blu)';
          return `
            <div style="display:flex; align-items:flex-start; gap:8px; background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:7px 10px;">
              <span style="font-size:8px; font-weight:900; color:${badgeColor}; background:var(--s2); border:1px solid var(--line); padding:2px 6px; border-radius:4px; flex-shrink:0; margin-top:1px; font-family:var(--font-mono);">${item.tag}</span>
              <span style="font-size:10px; color:var(--tx); font-weight:500; line-height:1.4;">${item.headline}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- 🛡️ POSITION GUARD (STOP-LOSS & TAKE-PROFIT) + ⚡ STAKING VAULT -->
    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:10px;">
      <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px;">
        <div style="font-size:10px; font-weight:900; color:var(--tx); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;">
          🛡️ ${assetData.symbol} STOP-LOSS &amp; TAKE-PROFIT
        </div>
        ${holdings > 0 ? `
          <div style="font-size:9px; color:var(--mu); margin-bottom:8px;">
            Active guard auto-sells ${holdings.toFixed(4)} ${assetData.symbol} if price crosses your targets.
          </div>
          ${protection ? `
            <div style="background:var(--bg); border:1px solid rgba(16,185,129,0.3); border-radius:6px; padding:7px 9px; margin-bottom:8px; font-size:9.5px; font-family:var(--font-mono);">
              ${protection.stopLossUsd ? `<div>🛡️ Stop-Loss: <b style="color:#ef4444;">$${protection.stopLossUsd.toFixed(2)}</b></div>` : ''}
              ${protection.takeProfitUsd ? `<div>🎯 Take-Profit: <b style="color:#10b981;">$${protection.takeProfitUsd.toFixed(2)}</b></div>` : ''}
            </div>
          ` : ''}
          <div style="display:flex; gap:6px; margin-bottom:6px;">
            <input id="crypto-sl-input" type="number" step="0.01" class="input" style="flex:1; height:30px; font-size:10px; background:var(--bg); color:var(--tx); border:1px solid var(--line); border-radius:6px; padding:0 8px;" placeholder="Stop-Loss $" value="${protection?.stopLossUsd ?? ''}" />
            <input id="crypto-tp-input" type="number" step="0.01" class="input" style="flex:1; height:30px; font-size:10px; background:var(--bg); color:var(--tx); border:1px solid var(--line); border-radius:6px; padding:0 8px;" placeholder="Take-Profit $" value="${protection?.takeProfitUsd ?? ''}" />
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn gold" style="flex:1; padding:5px; font-size:9px;" data-act="set-crypto-protection" data-id="${assetData.id}">SAVE GUARD</button>
            <button class="btn alt" style="padding:5px 9px; font-size:9px;" data-act="clear-crypto-protection" data-id="${assetData.id}">CLEAR</button>
          </div>
        ` : `
          <div style="font-size:9.5px; color:var(--mu);">Buy ${assetData.symbol} first to attach automated Stop-Loss &amp; Take-Profit targets.</div>
        `}
      </div>

      <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span style="font-size:10px; font-weight:900; color:var(--tx); text-transform:uppercase; letter-spacing:0.5px;">⚡ STAKING &amp; TREASURY YIELD</span>
          ${apy ? `<span style="font-size:8.5px; font-weight:900; color:#10b981; background:rgba(16,185,129,0.12); padding:1px 6px; border-radius:4px;">${(apy * 100).toFixed(1)}% APY</span>` : ''}
        </div>
        ${apy ? `
          <div style="font-size:9.5px; color:var(--mu); margin-bottom:8px;">
            Staked: <b style="color:var(--blu); font-family:var(--font-mono);">${stakedQty.toFixed(4)} ${assetData.symbol}</b> · Total Yield Earned: <b style="color:#10b981;">$${Math.round(S.cryptoStakingYieldEarnedUsd || 0).toLocaleString()}</b>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn gold" style="flex:1; padding:6px; font-size:9px;" data-act="stake-crypto" data-id="${assetData.id}" ${holdings <= 0 ? 'disabled' : ''}>STAKE 50%</button>
            <button class="btn alt" style="flex:1; padding:6px; font-size:9px;" data-act="unstake-crypto" data-id="${assetData.id}" ${stakedQty <= 0 ? 'disabled' : ''}>UNSTAKE ALL</button>
          </div>
        ` : `
          <div style="font-size:9.5px; color:var(--mu);">
            Native staking is supported on <b>USDC (5.2%)</b>, <b>ETH (4.1%)</b>, <b>SOL (6.8%)</b>, <b>ADA (4.5%)</b>, <b>AVAX (7.2%)</b>, and <b>LINK (5.0%)</b>.
          </div>
        `}
      </div>
    </div>

    <!-- 🔔 PRICE ALERTS -->
    <div style="background:var(--s1); border:1px solid var(--line); border-left:4px solid var(--grn); border-radius:12px; padding:14px; box-shadow:var(--shadow-sm);">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <div style="font-size:11px; font-weight:900; color:var(--tx); text-transform:uppercase; letter-spacing:0.5px;">
          🔔 PRICE ALERTS
        </div>
        <span style="font-size:9px; font-weight:800; font-family:var(--font-mono); color:${alerts.length > 0 ? 'var(--grn)' : 'var(--mu)'}; background:var(--s2); border:1px solid var(--line); padding:2px 8px; border-radius:999px;">
          ${alerts.length} / 12 ACTIVE
        </span>
      </div>
      <div style="display:flex; gap:6px; margin-bottom:8px;">
        <input id="crypto-alert-price-input" type="number" step="0.01" class="input" style="flex:1; height:32px; font-size:10.5px; background:var(--bg); color:var(--tx); border:1px solid var(--line); border-radius:6px; padding:0 10px; font-family:var(--font-mono);" placeholder="Target $ for ${assetData.symbol} (Now $${assetData.price.toFixed(2)})" />
        <button class="btn gold" style="padding:6px 12px; font-size:9.5px;" data-act="add-crypto-alert" data-id="${assetData.id}" data-dir="above">▲ ABOVE</button>
        <button class="btn alt" style="padding:6px 12px; font-size:9.5px;" data-act="add-crypto-alert" data-id="${assetData.id}" data-dir="below">▼ BELOW</button>
      </div>
      ${alerts.length > 0 ? `
        <div style="display:flex; flex-wrap:wrap; gap:6px;">
          ${alerts.map((al: any) => {
            const m = getCryptoMarketData(al.assetId);
            return `
              <span style="display:inline-flex; align-items:center; gap:6px; background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:4px 8px; font-size:9.5px; font-family:var(--font-mono); color:var(--tx);">
                <span>${m?.symbol || al.assetId.toUpperCase()} ${al.direction === 'above' ? '≥' : '≤'} $${al.targetPrice}</span>
                <button class="btn alt" style="padding:0 5px; font-size:8.5px;" data-act="remove-crypto-alert" data-id="${al.id}">✕</button>
              </span>
            `;
          }).join('')}
        </div>
      ` : `<div style="font-size:9.5px; color:var(--mu);">No active price alerts. Set a target above to receive live notifications.</div>`}
    </div>
  `;
}
