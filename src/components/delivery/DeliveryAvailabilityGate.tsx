import React, { Suspense, lazy, useState } from 'react';
import {
  MapPin,
  Navigation,
  Map,
  Mail,
  X,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useDeliveryAvailability } from '../../context/DeliveryContext';
import { PincodeChecker } from './PincodeChecker';
import { DeliveryResult } from './DeliveryResult';

type GateView = 'gate' | 'map' | 'pincode' | 'result';

const LocationPicker = lazy(() => import('./LocationPicker').then(m => ({ default: m.LocationPicker })));

export const DeliveryAvailabilityGate: React.FC = () => {
  const location = useLocation();
  const {
    deliveryGateOpen,
    closeDeliveryGate,
    verifiedLocation,
    deliverySettings,
    verifyCoordinates,
    clearDeliveryVerification,
  } = useDeliveryAvailability();

  const [activeView, setActiveView] = useState<GateView>(() =>
    verifiedLocation && verifiedLocation.verified ? 'result' : 'gate'
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  if (!deliveryGateOpen || location.pathname.replace(/\/+$/, '') === '/links') return null;

  const handleUseCurrentLocation = () => {
    setGpsLoading(true);
    setGeoError(null);

    if (!('geolocation' in navigator)) {
      setGeoError('Geolocation is not supported by your browser. Please select your location on the map.');
      setGpsLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        verifyCoordinates(latitude, longitude, 'gps', 'Current Device Location');
        setGpsLoading(false);
        setActiveView('result');
      },
      (error) => {
        setGpsLoading(false);
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setGeoError('Location permission denied. Please allow location access or choose your location on the map.');
            break;
          case error.POSITION_UNAVAILABLE:
            setGeoError('Location information is unavailable. Please choose your location on the map.');
            break;
          case error.TIMEOUT:
            setGeoError('Location request timed out. Please try again or choose your location on the map.');
            break;
          default:
            setGeoError('Unable to detect location. Please select your address on the map.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      }
    );
  };

  const handleMapConfirm = (lat: number, lon: number) => {
    verifyCoordinates(lat, lon, 'map', 'Selected Location Pin');
    setActiveView('result');
  };

  const handleCheckAnotherLocation = () => {
    clearDeliveryVerification();
    setGeoError(null);
    setActiveView('gate');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-gate-heading"
      className="fixed inset-0 z-[100] bg-[#2E1A16]/65 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
    >
      <div className="bg-[#F8F1E9] text-[#2E1A16] w-full max-w-lg rounded-t-[32px] sm:rounded-3xl shadow-2xl border border-[#E7DACB] overflow-hidden max-h-[92dvh] pb-[max(0rem,env(safe-area-inset-bottom,0px))] flex flex-col">
        {/* Mobile Drag Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <span className="w-10 h-1 rounded-full bg-[#DDCBBB]" />
        </div>

        {/* Brand Banner Bar */}
        <div className="bg-[#FFFFFF] text-[#2E1A16] px-5 sm:px-6 py-3.5 flex items-center justify-between border-b border-[#E7DACB]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#B83A52]/15 flex items-center justify-center border border-[#B83A52]/30">
              <Sparkles className="w-4 h-4 text-[#B83A52]" />
            </div>
            <div>
              <span className="font-serif font-bold tracking-wider text-base text-[#1F1310]">Bakes N Blooms</span>
              <span className="text-[10px] text-[#8E2840] block -mt-0.5 uppercase tracking-widest font-sans font-semibold">
                Jagat Farm, Greater Noida
              </span>
            </div>
          </div>

          {/* Close button if user already verified previously */}
          {verifiedLocation && verifiedLocation.verified && (
            <button
              type="button"
              onClick={closeDeliveryGate}
              className="p-1.5 rounded-full text-[#6E5A52] hover:text-[#2E1A16] hover:bg-[#F8F1E9] transition-colors"
              aria-label="Close delivery gate"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Content Container */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-6">
          {/* VIEW: RESULT */}
          {activeView === 'result' && verifiedLocation && (
            <DeliveryResult
              verifiedLocation={verifiedLocation}
              settings={deliverySettings}
              onContinueShopping={closeDeliveryGate}
              onCheckAnotherLocation={handleCheckAnotherLocation}
            />
          )}

          {/* VIEW: MAP PICKER */}
          {activeView === 'map' && (
            <Suspense
              fallback={
                <div className="flex h-64 items-center justify-center text-sm text-[#6E5A52]">
                  Loading map...
                </div>
              }
            >
              <LocationPicker
                storeLat={deliverySettings.storeLatitude}
                storeLon={deliverySettings.storeLongitude}
                radiusKm={deliverySettings.radiusKm}
                deliveryEnabled={deliverySettings.enabled}
                initialLat={verifiedLocation?.latitude}
                initialLon={verifiedLocation?.longitude}
                onConfirmLocation={handleMapConfirm}
                onCancel={() => setActiveView('gate')}
              />
            </Suspense>
          )}

          {/* VIEW: PINCODE CHECKER */}
          {activeView === 'pincode' && (
            <PincodeChecker
              allowedPincodes={deliverySettings.allowedPincodes}
              onUseGps={handleUseCurrentLocation}
              onOpenMap={() => setActiveView('map')}
              onCancel={() => setActiveView('gate')}
            />
          )}

          {/* VIEW: DEFAULT GATE SELECTION */}
          {activeView === 'gate' && (
            <div className="text-center space-y-6">
              {/* Floral & Store Header */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E2840] bg-[#B83A52]/10 border border-[#B83A52]/20 px-3.5 py-1 rounded-full inline-block">
                  Artisanal Cakes • Flowers • Gifts
                </span>

                <h2
                  id="delivery-gate-heading"
                  className="font-serif text-3xl sm:text-4xl font-bold text-[#2E1A16] tracking-tight"
                >
                  Verify Delivery Availability
                </h2>

                <p className="text-sm sm:text-base text-[#6E5A52] max-w-sm mx-auto leading-relaxed">
                  We prepare our fresh blooms, cakes and hampers daily within{' '}
                  <strong className="text-[#1F1310] font-bold">{deliverySettings.radiusKm} km</strong> of our Jagat Farm, Gamma 1, Greater Noida store.
                </p>

                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFFFFF] border border-[#E7DACB] text-xs font-semibold text-[#1F1310]">
                  <MapPin className="w-3.5 h-3.5 text-[#B83A52]" />
                  <span>{deliverySettings.storeName || 'Bakes N Blooms – Jagat Farm, Greater Noida'}</span>
                </div>
              </div>

              {/* Geolocation error notice */}
              {geoError && (
                <div className="bg-[#FFF8E6] border border-[#B83A52]/40 rounded-2xl p-3.5 text-xs text-left text-[#856404] flex items-start gap-2.5 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-[#B83A52] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">{geoError}</p>
                    <p className="text-[#6E5A52]">
                      You can easily use option 2 to drop your pin on the map below.
                    </p>
                  </div>
                </div>
              )}

              {/* Three Options */}
              <div className="space-y-3 pt-1">
                {/* OPTION 1: CURRENT LOCATION (PRIMARY) */}
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={gpsLoading}
                  className="w-full py-4 px-6 rounded-full bg-[#8E2840] hover:bg-[#8E2840] text-[#F8F1E9] font-serif text-sm sm:text-base font-bold tracking-wide shadow-md flex items-center justify-center gap-2.5 transition-all disabled:opacity-75 cursor-pointer"
                >
                  {gpsLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-[#B83A52]" />
                      <span>Detecting your location...</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="w-4 h-4 fill-current text-[#B83A52]" />
                      <span>Use My Current Location</span>
                    </>
                  )}
                </button>

                <div className="relative py-1 flex items-center justify-center">
                  <div className="border-t border-[#E7DACB] w-full" />
                  <span className="bg-[#F8F1E9] px-3 text-[10px] font-bold text-[#6E5A52] uppercase tracking-[0.2em] absolute">
                    or
                  </span>
                </div>

                {/* OPTION 2: CHOOSE ON MAP */}
                <button
                  type="button"
                  onClick={() => setActiveView('map')}
                  className="w-full py-3.5 px-6 rounded-full bg-[#FFFFFF] hover:bg-[#F3E8DC] border border-[#E7DACB] hover:border-[#2E1A16] active:scale-98 text-[#2E1A16] font-serif text-sm font-bold tracking-wide shadow-xs flex items-center justify-center gap-2.5 transition-all cursor-pointer"
                >
                  <Map className="w-4 h-4 text-[#B83A52]" />
                  <span>Choose Location on Map</span>
                </button>

                {/* OPTION 3: ENTER PINCODE */}
                <button
                  type="button"
                  onClick={() => setActiveView('pincode')}
                  className="w-full py-3 px-6 rounded-full bg-[#FFFFFF] hover:bg-[#F3E8DC] border border-[#E7DACB] active:scale-98 text-[#6E5A52] hover:text-[#2E1A16] font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 text-[#B83A52]" />
                  <span>Enter Postal Pincode (e.g. 201310)</span>
                </button>
              </div>

              {/* Privacy assurance */}
              <p className="text-[11px] text-[#6E5A52] leading-snug">
                🔒 We only use your location to calculate delivery distance. Your coordinates are never shared or stored permanently without an order.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
