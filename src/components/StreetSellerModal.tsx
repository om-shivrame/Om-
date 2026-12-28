import { ShoppingBag, Store, Utensils, Volume2, X } from 'lucide-react';
import { MARKET_ITEMS } from '../data/jalgaonData';
import type { InventoryEntry, MarketItem, StreetSeller } from '../types/game';

interface StreetSellerModalProps {
  seller: StreetSeller;
  wallet: number;
  inventory: InventoryEntry[];
  onBuy: (item: MarketItem) => void;
  onBuyAndEat: (item: MarketItem) => void;
  onHearCall: () => void;
  onOpenFullMarket: () => void;
  onClose: () => void;
}

export function StreetSellerModal({
  seller,
  wallet,
  inventory,
  onBuy,
  onBuyAndEat,
  onHearCall,
  onOpenFullMarket,
  onClose,
}: StreetSellerModalProps) {
  const sellerItems = seller.itemIds
    .map((id) => MARKET_ITEMS.find((m) => m.id === id))
    .filter((m): m is MarketItem => Boolean(m));

  const getQty = (id: string) => inventory.find((e) => e.item.id === id)?.quantity || 0;

  return (
    <div className="fixed inset-0 z-35 flex items-center justify-center p-4 bg-black/55">
      <div
        className="w-full max-w-md rounded-3xl overflow-hidden text-white"
        style={{
          background: 'linear-gradient(165deg, #273245 0%, #141a24 55%, #0b0e14 100%)',
          border: '1.5px solid rgba(251, 191, 36, 0.45)',
          boxShadow:
            '0 7px 0 rgba(7, 10, 15, 0.95), 0 24px 48px rgba(0, 0, 0, 0.72), inset 0 1px 2px rgba(255, 255, 255, 0.28)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 flex items-start justify-between gap-3"
          style={{
            background: 'linear-gradient(180deg, rgba(217,119,6,0.22) 0%, rgba(15,23,42,0) 100%)',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-marathi text-amber-300 leading-tight">
              {seller.marathi}
            </div>
            <h2 className="font-display text-lg font-bold text-white leading-tight truncate mt-0.5">
              {seller.sellerName}
            </h2>
            <p className="text-xs text-zinc-300 mt-0.5 truncate">{seller.stallTitle}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="px-2.5 py-1 rounded-xl text-xs font-bold font-mono-num text-amber-300"
              style={{
                background: '#0c1016',
                border: '1px solid rgba(251,191,36,0.35)',
                boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.65)',
              }}
            >
              ₹{wallet.toLocaleString('en-IN')}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-zinc-300 hover:text-white cursor-pointer"
              style={{
                background: 'linear-gradient(180deg, #334155 0%, #1e293b 100%)',
                border: '1px solid rgba(255,255,255,0.18)',
              }}
              aria-label="Close seller stall"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Marathi Seller Call Strip */}
        <button
          type="button"
          onClick={onHearCall}
          className="w-full px-5 py-2.5 flex items-center gap-2.5 text-left cursor-pointer hover:bg-white/5 transition-colors"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
        >
          <span
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-amber-200"
            style={{
              background: 'linear-gradient(180deg, #f59e0b 0%, #b45309 100%)',
              border: '1px solid rgba(254,243,199,0.6)',
              boxShadow: '0 2px 0 #78350f',
            }}
          >
            <Volume2 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-marathi text-amber-200 truncate">“{seller.callMarathi}”</div>
            <div className="text-[10.5px] text-zinc-400 truncate">{seller.callEnglish}</div>
          </div>
        </button>

        {/* Items to Buy & Purchase */}
        <div className="p-4 space-y-2.5 max-h-[52vh] overflow-y-auto hud-scroll">
          {sellerItems.map((item) => {
            const canAfford = wallet >= item.price;
            const qty = getQty(item.id);
            const isFood = item.category === 'street_food';

            return (
              <div
                key={item.id}
                className="rounded-2xl p-3 flex flex-col gap-2"
                style={{
                  background: 'linear-gradient(180deg, #1b2331 0%, #10151d 100%)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 10px rgba(0,0,0,0.35)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white">{item.name}</span>
                      <span className="text-[11px] font-marathi text-amber-300">{item.marathi}</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold font-mono-num text-amber-300">
                      ₹{item.price}
                    </div>
                    {qty > 0 && (
                      <div className="text-[10px] text-emerald-400 font-semibold">
                        Owned ×{qty}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuy(item)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-transform active:translate-y-[1px] ${
                      canAfford ? 'text-white cursor-pointer' : 'text-zinc-500 cursor-not-allowed'
                    }`}
                    style={
                      canAfford
                        ? {
                            background: 'linear-gradient(180deg, #fbbf24 0%, #ea580c 55%, #9a3412 100%)',
                            border: '1px solid rgba(254,243,199,0.72)',
                            boxShadow: '0 3px 0 #7c2d12, inset 0 1px 1px rgba(255,255,255,0.42)',
                          }
                        : {
                            background: '#1e293b',
                            border: '1px solid rgba(255,255,255,0.08)',
                          }
                    }
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Buy ₹{item.price}</span>
                  </button>

                  {isFood && (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyAndEat(item)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-transform active:translate-y-[1px] ${
                        canAfford ? 'text-white cursor-pointer' : 'text-zinc-500 cursor-not-allowed'
                      }`}
                      style={
                        canAfford
                          ? {
                              background: 'linear-gradient(180deg, #4ade80 0%, #16a34a 55%, #14532d 100%)',
                              border: '1px solid rgba(187,247,208,0.72)',
                              boxShadow: '0 3px 0 #14532d, inset 0 1px 1px rgba(255,255,255,0.4)',
                            }
                          : {
                              background: '#1e293b',
                              border: '1px solid rgba(255,255,255,0.08)',
                            }
                      }
                    >
                      <Utensils className="w-3.5 h-3.5" />
                      <span>Purchase & Eat</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div
          className="px-4 py-3 flex items-center justify-between gap-2"
          style={{ borderTop: '1px solid rgba(255,255,255,0.1)', background: '#0e1218' }}
        >
          <button
            type="button"
            onClick={onOpenFullMarket}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-200 hover:text-white cursor-pointer"
            style={{
              background: 'linear-gradient(180deg, #273245 0%, #151b26 100%)',
              border: '1px solid rgba(255,255,255,0.16)',
            }}
          >
            <Store className="w-3.5 h-3.5 text-amber-400" />
            <span>Browse Full Market</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
