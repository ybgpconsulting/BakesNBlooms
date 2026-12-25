import React, { useState } from 'react';
import { Navigation, Map, AlertCircle, CheckCircle2 } from 'lucide-react';

interface PincodeCheckerProps {
  onUseGps: () => void;
  onOpenMap: () => void;
  onCancel: () => void;
  allowedPincodes?: string[];
}

export const PincodeChecker: React.FC<PincodeCheckerProps> = ({
  onUseGps,
  onOpenMap,
  onCancel,
  allowedPincodes,
}) => {
  const [pincode, setPincode] = useState('');
  const [checkedState, setCheckedState] = useState<{
    checked: boolean;
    isAccepted: boolean;
    message: string;
  } | null>(null);

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pincode.trim().replace(/[^0-9]/g, '');

    if (cleanPin.length !== 6) {
      setCheckedState({
        checked: true,
        isAccepted: false,
        message: 'Please enter a valid 6-digit Indian postal pincode.',
      });
      return;
    }

    const hasPincodeRestrictions = Boolean(allowedPincodes?.length);
    const isMatch = hasPincodeRestrictions ? (allowedPincodes?.includes(cleanPin) ?? false) : true;

    if (isMatch) {
      setCheckedState({
        checked: true,
        isAccepted: true,
        message: hasPincodeRestrictions
          ? `Pincode ${cleanPin} is listed in our current service area.`
          : `Pincode ${cleanPin} accepted. Confirm delivery eligibility for your exact address on the map.`,
      });
    } else {
      setCheckedState({
        checked: true,
        isAccepted: false,
        message: `Pincode ${cleanPin} is not included in our current service-area list.`,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h4 className="font-serif text-xl font-bold text-[#2E1A16]">Verify by Postal Pincode</h4>
        <p className="text-xs text-[#6E5A52]">
          Enter your 6-digit pincode, then confirm your exact address on the map.
        </p>
      </div>

      <form onSubmit={handleCheck} className="space-y-3">
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            placeholder="e.g. 201310"
            value={pincode}
            onChange={(e) => {
              setPincode(e.target.value);
              if (checkedState) setCheckedState(null);
            }}
            className="flex-1 px-4 py-3 bg-[#FFFFFF] border border-[#E7DACB] rounded-2xl text-sm font-semibold text-[#2E1A16] placeholder:text-[#6E5A52]/60 focus:outline-none focus:border-[#2E1A16] focus:ring-1 focus:ring-[#2E1A16]"
          />
          <button
            type="submit"
            className="px-6 py-3 bg-[#8E2840] hover:bg-[#8E2840] text-[#F8F1E9] font-serif font-bold text-xs rounded-2xl shadow-xs transition-all cursor-pointer"
          >
            Verify
          </button>
        </div>
      </form>

      {/* Verification Notice */}
      {checkedState && (
        <div className="animate-in fade-in duration-200 space-y-3">
          {checkedState.isAccepted ? (
            <div className="bg-[#b83a52]/10 border border-[#b83a52]/25 rounded-2xl p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-[#b83a52]">
                <CheckCircle2 className="w-5 h-5 text-[#b83a52] shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-serif font-bold text-base text-[#b83a52]">{checkedState.message}</p>
                  <p className="text-[#6E5A52] leading-relaxed">
                    <strong>Note:</strong> A pincode covers a wide area. Confirm exact eligibility with your current location or a pin on the map:
                  </p>
                </div>
              </div>

              {/* Exact Coordinate Confirmation Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={onUseGps}
                  className="w-full py-2.5 px-3 rounded-full bg-[#2E1A16] hover:bg-[#1f1310] text-[#F8F1E9] text-xs font-serif font-bold shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#B83A52]" />
                  <span>Use Current Location</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="w-full py-2.5 px-3 bg-[#FFFFFF] border border-[#E7DACB] hover:border-[#2E1A16] active:scale-95 text-[#2E1A16] rounded-full text-xs font-serif font-bold shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Map className="w-3.5 h-3.5 text-[#B83A52]" />
                  <span>Choose Pin on Map</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-[#FFFFFF] border border-[#E7DACB] rounded-2xl p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-[#6E5A52]">
                <AlertCircle className="w-5 h-5 text-[#B83A52] shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-serif font-bold text-base text-[#2E1A16]">{checkedState.message}</p>
                  <p className="text-[#6E5A52] leading-relaxed">
                    Delivery availability depends on your exact location and the current store settings. If you may be near the service-area boundary, check your coordinates on the map or contact the store.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenMap}
                className="w-full py-2.5 px-3 bg-[#F8F1E9] border border-[#E7DACB] hover:border-[#2E1A16] text-[#2E1A16] rounded-full text-xs font-serif font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Map className="w-3.5 h-3.5 text-[#B83A52]" />
                <span>Verify on Map Anyway</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Back to main choices */}
      <div className="pt-2 text-center">
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-[#6E5A52] hover:text-[#2E1A16] transition-colors cursor-pointer"
        >
          ← Return to options
        </button>
      </div>
    </div>
  );
};
